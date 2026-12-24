/**
 * CalcFisio — Calculadora de Percentiles Pediátricos (OMS 2006 / 2007)
 * Usa tablas oficiales LMS (window.CalcFisioWhoLms) y utilidades compartidas (window.CalcFisioUtils).
 * Compatible con navegador y Node.js (UMD).
 */
(function (root, factory) {
  var whoData = null;
  var utils = null;
  if (typeof module !== 'undefined' && module.exports) {
    try { whoData = require('./who-lms-data.js'); } catch (_) {}
    try { utils = require('./calc-utils.js'); } catch (_) {}
  }
  if (!whoData && root && root.CalcFisioWhoLms) whoData = root.CalcFisioWhoLms;
  if (!utils && root && root.CalcFisioUtils) utils = root.CalcFisioUtils;

  var api = factory(whoData, utils);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalcFisioPediatria = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (WHO_DATA, UTILS) {
  'use strict';

  var DAYS_PER_MONTH = 30.4375;
  var KG_PER_LB = 0.45359237;
  var CM_PER_IN = 2.54;

  var PERCENTILE_CURVES = [
    { key: 'P3', z: -1.88079, color: '#dc2626', dash: '4 3', width: 1.3 },
    { key: 'P15', z: -1.03643, color: '#d97706', dash: '3 3', width: 1.25 },
    { key: 'P50', z: 0, color: '#0f766e', dash: '', width: 2.2 },
    { key: 'P85', z: 1.03643, color: '#d97706', dash: '3 3', width: 1.25 },
    { key: 'P97', z: 1.88079, color: '#dc2626', dash: '4 3', width: 1.3 }
  ];

  var ZSCORE_CURVES = [
    { key: '-3', z: -3, color: '#991b1b', dash: '2 3', width: 1.15 },
    { key: '-2', z: -2, color: '#dc2626', dash: '4 3', width: 1.3 },
    { key: '-1', z: -1, color: '#d97706', dash: '3 3', width: 1.2 },
    { key: '0', z: 0, color: '#0f766e', dash: '', width: 2.2 },
    { key: '+1', z: 1, color: '#d97706', dash: '3 3', width: 1.2 },
    { key: '+2', z: 2, color: '#dc2626', dash: '4 3', width: 1.3 },
    { key: '+3', z: 3, color: '#991b1b', dash: '2 3', width: 1.15 }
  ];

  function getLang(overrideLang) {
    if (overrideLang === 'en' || overrideLang === 'es') return overrideLang;
    if (UTILS && typeof UTILS.getLang === 'function') return UTILS.getLang();
    if (typeof document !== 'undefined' && document.documentElement) {
      return /^en/i.test(document.documentElement.lang || '') ? 'en' : 'es';
    }
    return 'es';
  }

  function parseNum(raw) {
    if (UTILS && typeof UTILS.parseLocaleNumber === 'function') {
      return UTILS.parseLocaleNumber(raw);
    }
    if (raw === null || raw === undefined || raw === '') return null;
    var n = Number(String(raw).trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }

  function fmtNum(val, dec, lang) {
    if (UTILS && typeof UTILS.formatNumber === 'function') {
      return UTILS.formatNumber(val, dec, lang);
    }
    if (!Number.isFinite(val)) return '—';
    var s = val.toFixed(dec);
    return lang === 'en' ? s : s.replace('.', ',');
  }

  function fmtSigned(val, dec, lang) {
    if (UTILS && typeof UTILS.formatSigned === 'function') {
      return UTILS.formatSigned(val, dec, '', lang);
    }
    if (!Number.isFinite(val)) return '—';
    var r = Number(val.toFixed(dec));
    if (Object.is(r, -0)) r = 0;
    return (r > 0 ? '+' : r < 0 ? '−' : '') + fmtNum(Math.abs(r), dec, lang);
  }

  function formatPercentile(p, lang) {
    if (!Number.isFinite(p)) return '—';
    var activeLang = getLang(lang);
    if (p < 0.1) return activeLang === 'en' ? '< P0.1' : '< P0,1';
    if (p > 99.9) return activeLang === 'en' ? '> P99.9' : '> P99,9';
    return 'P' + fmtNum(p, 1, activeLang);
  }

  /**
   * Función error de Gauss (Abramowitz & Stegun 7.1.26, error < 1.5e-7).
   */
  function erf(x) {
    var sign = x < 0 ? -1 : 1;
    var ax = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * ax);
    var a1 = 0.254829592;
    var a2 = -0.284496736;
    var a3 = 1.421413741;
    var a4 = -1.453152027;
    var a5 = 1.061405429;
    var poly = (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t;
    return sign * (1 - poly * Math.exp(-ax * ax));
  }

  function normalCdf(z) {
    if (!Number.isFinite(z)) return NaN;
    return 0.5 * (1 + erf(z / Math.SQRT2));
  }

  function interpolateLms(table, x) {
    if (!table || !table.rows || !table.rows.length) return null;
    var rows = table.rows;
    var start = table.start;
    var step = table.step;
    var maxX = start + (rows.length - 1) * step;
    var cx = Math.max(start, Math.min(maxX, x));
    var fIdx = (cx - start) / step;
    var i0 = Math.floor(fIdx);
    var i1 = Math.min(rows.length - 1, i0 + 1);
    var frac = fIdx - i0;
    var r0 = rows[i0];
    var r1 = rows[i1];
    return [
      r0[0] + (r1[0] - r0[0]) * frac,
      r0[1] + (r1[1] - r0[1]) * frac,
      r0[2] + (r1[2] - r0[2]) * frac
    ];
  }

  function lmsValueAtZ(L, M, S, z) {
    if (Math.abs(L) < 1e-7) return M * Math.exp(S * z);
    var base = 1 + L * S * z;
    if (base <= 0) return NaN;
    return M * Math.pow(base, 1 / L);
  }

  /**
   * Cálculo exacto de puntaje Z OMS (método Box-Cox LMS y cola restringida |Z|>3 cuando corresponde).
   */
  function computeWhoZScore(y, L, M, S, restrictedTail) {
    if (!Number.isFinite(y) || y <= 0 || !Number.isFinite(M) || M <= 0 || !Number.isFinite(S) || S <= 0) {
      return NaN;
    }
    var z = Math.abs(L) < 1e-7
      ? Math.log(y / M) / S
      : (Math.pow(y / M, L) - 1) / (L * S);

    if (restrictedTail) {
      if (z > 3) {
        var sd3p = lmsValueAtZ(L, M, S, 3);
        var sd2p = lmsValueAtZ(L, M, S, 2);
        var sd23p = sd3p - sd2p;
        if (Number.isFinite(sd23p) && sd23p > 0) {
          z = 3 + (y - sd3p) / sd23p;
        }
      } else if (z < -3) {
        var sd3n = lmsValueAtZ(L, M, S, -3);
        var sd2n = lmsValueAtZ(L, M, S, -2);
        var sd23n = sd2n - sd3n;
        if (Number.isFinite(sd23n) && sd23n > 0) {
          z = -3 + (y - sd3n) / sd23n;
        }
      }
    }
    return z;
  }

  function parseIsoDateUtc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return null;
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var ms = Date.UTC(y, mo - 1, d);
    var dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
      return null;
    }
    return ms;
  }

  function computeAgeFromDates(dobIso, measIso) {
    var t0 = parseIsoDateUtc(dobIso);
    var t1 = parseIsoDateUtc(measIso);
    if (t0 === null || t1 === null) return null;
    var days = Math.round((t1 - t0) / 86400000);
    if (days < 0) return { error: 'negative_age', days: days };
    var months = days / DAYS_PER_MONTH;
    var yearsFloor = Math.floor(months / 12);
    var remMonths = months - yearsFloor * 12;
    return { days: days, months: months, yearsFloor: yearsFloor, remMonths: remMonths };
  }

  function standardizeLengthHeight(ageMonths, rawCm, measureMode) {
    if (!Number.isFinite(rawCm) || rawCm <= 0) return null;
    var mode = measureMode || 'auto';
    var isUnder24 = ageMonths < 24;
    var stdCm = rawCm;
    var adjustmentCm = 0;
    var targetPosture = isUnder24 ? 'recumbent' : 'standing';

    if (isUnder24 && mode === 'standing') {
      stdCm = rawCm + 0.7;
      adjustmentCm = 0.7;
    } else if (!isUnder24 && mode === 'recumbent') {
      stdCm = rawCm - 0.7;
      adjustmentCm = -0.7;
    }
    return {
      rawCm: rawCm,
      stdCm: stdCm,
      adjustmentCm: adjustmentCm,
      targetPosture: targetPosture,
      mode: mode
    };
  }

  function interpretIndicator(key, z, ageMonths, lang) {
    var isEn = lang === 'en';
    if (!Number.isFinite(z)) return null;

    if (key === 'lhfa') {
      if (z < -3) return { label: isEn ? 'Severe stunting' : 'Baja talla severa', tone: 'danger' };
      if (z < -2) return { label: isEn ? 'Stunting (low height)' : 'Baja talla', tone: 'warn' };
      if (z <= 2) return { label: isEn ? 'Normal height-for-age' : 'Talla adecuada', tone: 'ok' };
      return { label: isEn ? 'Tall for age' : 'Talla alta', tone: 'info' };
    }

    if (key === 'wfa') {
      if (z < -3) return { label: isEn ? 'Severe underweight' : 'Bajo peso severo', tone: 'danger' };
      if (z < -2) return { label: isEn ? 'Underweight' : 'Bajo peso', tone: 'warn' };
      if (z <= 2) return { label: isEn ? 'Normal weight-for-age' : 'Peso adecuado', tone: 'ok' };
      return { label: isEn ? 'High weight (assess BMI)' : 'Peso elevado (evaluar IMC)', tone: 'warn' };
    }

    if (key === 'hcfa') {
      if (z < -3) return { label: isEn ? 'Severe microcephaly' : 'Microcefalia severa', tone: 'danger' };
      if (z < -2) return { label: isEn ? 'Microcephaly' : 'Microcefalia', tone: 'warn' };
      if (z <= 2) return { label: isEn ? 'Normal head circ.' : 'Perímetro adecuado', tone: 'ok' };
      if (z <= 3) return { label: isEn ? 'Macrocephaly' : 'Macrocefalia', tone: 'warn' };
      return { label: isEn ? 'Severe macrocephaly' : 'Macrocefalia severa', tone: 'danger' };
    }

    // bfa or wflh
    var under5 = key === 'wflh' || ageMonths < 60;
    if (under5) {
      if (z < -3) return { label: isEn ? 'Severe wasting' : 'Emaciación severa', tone: 'danger' };
      if (z < -2) return { label: isEn ? 'Wasting' : 'Emaciación', tone: 'warn' };
      if (z <= 1) return { label: isEn ? 'Normal' : 'Normal', tone: 'ok' };
      if (z <= 2) return { label: isEn ? 'Possible risk of overweight' : 'Riesgo de sobrepeso', tone: 'info' };
      if (z <= 3) return { label: isEn ? 'Overweight' : 'Sobrepeso', tone: 'warn' };
      return { label: isEn ? 'Obesity' : 'Obesidad', tone: 'danger' };
    }

    // BMI-for-age 5-19 years (WHO 2007)
    if (z < -3) return { label: isEn ? 'Severe thinness' : 'Delgadez severa', tone: 'danger' };
    if (z < -2) return { label: isEn ? 'Thinness' : 'Delgadez', tone: 'warn' };
    if (z <= 1) return { label: isEn ? 'Normal BMI-for-age' : 'Normal', tone: 'ok' };
    if (z <= 2) return { label: isEn ? 'Overweight' : 'Sobrepeso', tone: 'warn' };
    if (z <= 3) return { label: isEn ? 'Obesity' : 'Obesidad', tone: 'danger' };
    return { label: isEn ? 'Severe obesity' : 'Obesidad severa', tone: 'danger' };
  }

  function evaluateIndicator(params) {
    var key = params.key;
    var table = params.table;
    var x = params.x;
    var value = params.value;
    var restrictedTail = params.restrictedTail;
    var ageMonths = params.ageMonths;
    var lang = params.lang;
    var title = params.title;
    var unit = params.unit;
    var decimals = params.decimals;

    if (!Number.isFinite(value) || value <= 0) {
      return {
        key: key, title: title, unit: unit, decimals: decimals,
        applicable: false, reason: params.missingReason || 'missing_input'
      };
    }

    var lms = interpolateLms(table, x);
    if (!lms) {
      return { key: key, title: title, unit: unit, decimals: decimals, applicable: false, reason: 'out_of_range' };
    }

    var L = lms[0];
    var M = lms[1];
    var S = lms[2];
    var z = computeWhoZScore(value, L, M, S, restrictedTail);
    var p = normalCdf(z) * 100;
    var interp = interpretIndicator(key, z, ageMonths, lang);
    var p3 = lmsValueAtZ(L, M, S, -1.88079);
    var p15 = lmsValueAtZ(L, M, S, -1.03643);
    var p85 = lmsValueAtZ(L, M, S, 1.03643);
    var p97 = lmsValueAtZ(L, M, S, 1.88079);

    return {
      key: key,
      title: title,
      unit: unit,
      decimals: decimals,
      applicable: true,
      x: x,
      value: value,
      L: L,
      M: M,
      S: S,
      z: z,
      percentile: p,
      percentileLabel: formatPercentile(p, lang),
      p3: p3,
      p15: p15,
      p50: M,
      p85: p85,
      p97: p97,
      interpretation: interp,
      source: params.source,
      table: table
    };
  }

  function evaluatePediatricGrowth(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var sex = input && input.sex === 'girls' ? 'girls' : 'boys';
    var ageMonths = Number(input && input.ageMonths);
    if (!WHO_DATA || !WHO_DATA[sex]) {
      throw new Error('CalcFisioWhoLms data is not loaded.');
    }
    if (!Number.isFinite(ageMonths) || ageMonths < 0 || ageMonths > 228) {
      return {
        valid: false,
        error: isEn ? 'Age must be between 0 and 19 years (0–228 months).' : 'La edad debe estar entre 0 y 19 años (0–228 meses).'
      };
    }

    var ds = WHO_DATA[sex];
    var weightKg = Number(input.weightKg);
    var hasWeight = Number.isFinite(weightKg) && weightKg > 0;
    var lhStd = standardizeLengthHeight(ageMonths, Number(input.lengthHeightCm), input.measureMode);
    var hasLh = lhStd !== null;
    var headCircCm = Number(input.headCircCm);
    var hasHc = Number.isFinite(headCircCm) && headCircCm > 0;
    var bmi = hasWeight && hasLh ? weightKg / Math.pow(lhStd.stdCm / 100, 2) : NaN;
    var isUnder24 = ageMonths < 24;
    var org = isEn ? 'WHO' : 'OMS';
    var yUnit = isEn ? 'y' : 'a';
    var sourceAge = ageMonths <= 60 ? org + ' 2006' : org + ' 2007';

    // 1. Weight-for-age (0-10y / 0-120m)
    var wfa = ageMonths > 120
      ? {
          key: 'wfa',
          title: isEn ? 'Weight-for-age' : 'Peso / Edad',
          unit: 'kg',
          decimals: 2,
          applicable: false,
          reason: 'over_age',
          note: isEn
            ? 'WHO stops weight-for-age at 10 years (pubertal variation). Use BMI-for-age for ages 10–19.'
            : 'La OMS finaliza peso/edad a los 10 años (variación puberal). Evaluar con IMC/Edad.'
        }
      : evaluateIndicator({
          key: 'wfa',
          title: isEn ? 'Weight-for-age' : 'Peso / Edad',
          unit: 'kg',
          decimals: 2,
          table: ds.wfa,
          x: ageMonths,
          value: hasWeight ? weightKg : NaN,
          restrictedTail: true,
          ageMonths: ageMonths,
          lang: lang,
          source: ageMonths <= 60 ? org + ' 2006 (0–5' + yUnit + ')' : org + ' 2007 (5–10' + yUnit + ')',
          missingReason: isEn ? 'Enter weight' : 'Ingresá el peso'
        });

    // 2. Length / Height-for-age (0-19y)
    var lhfa = evaluateIndicator({
      key: 'lhfa',
      title: isUnder24
        ? (isEn ? 'Length-for-age' : 'Longitud / Edad')
        : (isEn ? 'Height-for-age' : 'Talla / Edad'),
      unit: 'cm',
      decimals: 1,
      table: isUnder24 ? ds.lhfaL : ds.lhfaH,
      x: ageMonths,
      value: hasLh ? lhStd.stdCm : NaN,
      restrictedTail: false,
      ageMonths: ageMonths,
      lang: lang,
      source: isUnder24 ? org + ' 2006 (<24m)' : (ageMonths <= 60 ? org + ' 2006 (2–5' + yUnit + ')' : org + ' 2007 (5–19' + yUnit + ')'),
      missingReason: isEn ? 'Enter length/height' : 'Ingresá longitud/talla'
    });

    // 3. BMI-for-age (0-19y)
    var bfa = evaluateIndicator({
      key: 'bfa',
      title: isEn ? 'BMI-for-age' : 'IMC / Edad',
      unit: 'kg/m²',
      decimals: 1,
      table: isUnder24 ? ds.bfaL : ds.bfaH,
      x: ageMonths,
      value: Number.isFinite(bmi) ? bmi : NaN,
      restrictedTail: true,
      ageMonths: ageMonths,
      lang: lang,
      source: sourceAge + (isUnder24 ? ' (<24m)' : (ageMonths <= 60 ? ' (2–5' + yUnit + ')' : ' (5–19' + yUnit + ')')),
      missingReason: isEn ? 'Enter weight & height' : 'Ingresá peso y talla'
    });

    // 4. Head circumference-for-age (0-5y / 0-60m)
    var hcfa = ageMonths > 60
      ? {
          key: 'hcfa',
          title: isEn ? 'Head circumference' : 'Perímetro cefálico',
          unit: 'cm',
          decimals: 1,
          applicable: false,
          reason: 'over_age',
          note: isEn
            ? 'WHO head circumference standard covers birth to 5 years (0–60 months).'
            : 'El estándar OMS de perímetro cefálico abarca de 0 a 5 años (0–60 meses).'
        }
      : evaluateIndicator({
          key: 'hcfa',
          title: isEn ? 'Head circumference' : 'Perímetro cefálico',
          unit: 'cm',
          decimals: 1,
          table: ds.hcfa,
          x: ageMonths,
          value: hasHc ? headCircCm : NaN,
          restrictedTail: false,
          ageMonths: ageMonths,
          lang: lang,
          source: org + ' 2006 (0–5' + yUnit + ')',
          missingReason: isEn ? 'Optional (0–5y)' : 'Opcional (0–5 años)'
        });

    // 5. Weight-for-Length (<24m, 45-110 cm) / Weight-for-Height (24-60m, 65-120 cm)
    var wflh;
    if (ageMonths > 60) {
      wflh = {
        key: 'wflh',
        title: isEn ? 'Weight-for-height' : 'Peso / Talla',
        unit: 'kg',
        decimals: 2,
        applicable: false,
        reason: 'over_age',
        note: isEn
          ? 'Weight-for-height applies up to 5 years. Use BMI-for-age above 5 years.'
          : 'Peso/Talla aplica hasta los 5 años. Desde los 5 años usar IMC/Edad.'
      };
    } else if (!hasWeight || !hasLh) {
      wflh = {
        key: 'wflh',
        title: isUnder24 ? (isEn ? 'Weight-for-length' : 'Peso / Longitud') : (isEn ? 'Weight-for-height' : 'Peso / Talla'),
        unit: 'kg',
        decimals: 2,
        applicable: false,
        reason: 'missing_input',
        note: isEn ? 'Enter weight & length/height' : 'Ingresá peso y longitud/talla'
      };
    } else {
      var minCm = isUnder24 ? 45 : 65;
      var maxCm = isUnder24 ? 110 : 120;
      if (lhStd.stdCm < minCm || lhStd.stdCm > maxCm) {
        wflh = {
          key: 'wflh',
          title: isUnder24 ? (isEn ? 'Weight-for-length' : 'Peso / Longitud') : (isEn ? 'Weight-for-height' : 'Peso / Talla'),
          unit: 'kg',
          decimals: 2,
          applicable: false,
          reason: 'out_of_range',
          note: isEn
            ? 'WHO range is ' + minCm + '–' + maxCm + ' cm.'
            : 'El rango OMS es ' + minCm + '–' + maxCm + ' cm.'
        };
      } else {
        wflh = evaluateIndicator({
          key: 'wflh',
          title: isUnder24 ? (isEn ? 'Weight-for-length' : 'Peso / Longitud') : (isEn ? 'Weight-for-height' : 'Peso / Talla'),
          unit: 'kg',
          decimals: 2,
          table: isUnder24 ? ds.wfl : ds.wfh,
          x: lhStd.stdCm,
          value: weightKg,
          restrictedTail: true,
          ageMonths: ageMonths,
          lang: lang,
          source: isUnder24 ? 'WHO 2006 (45–110 cm)' : 'WHO 2006 (65–120 cm)'
        });
      }
    }

    return {
      valid: true,
      lang: lang,
      sex: sex,
      ageMonths: ageMonths,
      weightKg: hasWeight ? weightKg : null,
      lengthHeight: lhStd,
      headCircCm: hasHc ? headCircCm : null,
      bmi: Number.isFinite(bmi) ? bmi : null,
      indicators: {
        wfa: wfa,
        lhfa: lhfa,
        bfa: bfa,
        hcfa: hcfa,
        wflh: wflh
      }
    };
  }

  function escapeXml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pickChartWindow(indicatorKey, ageMonths, zoom) {
    if (indicatorKey === 'wflh') {
      return ageMonths < 24
        ? { minX: 45, maxX: 110, xUnit: 'cm', mode: 'wfl' }
        : { minX: 65, maxX: 120, xUnit: 'cm', mode: 'wfh' };
    }
    if (indicatorKey === 'hcfa') {
      if (zoom === '0-24') return { minX: 0, maxX: 24, xUnit: 'mo' };
      if (zoom === '0-60') return { minX: 0, maxX: 60, xUnit: 'mo' };
      return ageMonths <= 24 ? { minX: 0, maxX: 24, xUnit: 'mo' } : { minX: 0, maxX: 60, xUnit: 'mo' };
    }
    if (indicatorKey === 'wfa') {
      if (zoom === '0-24') return { minX: 0, maxX: 24, xUnit: 'mo' };
      if (zoom === '0-60') return { minX: 0, maxX: 60, xUnit: 'mo' };
      if (zoom === '60-120') return { minX: 60, maxX: 120, xUnit: 'mo' };
      if (zoom === 'full') return { minX: 0, maxX: 120, xUnit: 'mo' };
      if (ageMonths < 24) return { minX: 0, maxX: 24, xUnit: 'mo' };
      if (ageMonths <= 60) return { minX: 0, maxX: 60, xUnit: 'mo' };
      return { minX: 60, maxX: 120, xUnit: 'mo' };
    }
    // lhfa / bfa
    if (zoom === '0-24') return { minX: 0, maxX: 24, xUnit: 'mo' };
    if (zoom === '24-60') return { minX: 24, maxX: 60, xUnit: 'mo' };
    if (zoom === '0-60') return { minX: 0, maxX: 60, xUnit: 'mo' };
    if (zoom === '60-228') return { minX: 60, maxX: 228, xUnit: 'mo' };
    if (zoom === 'full') return { minX: 0, maxX: 228, xUnit: 'mo' };
    if (ageMonths < 24) return { minX: 0, maxX: 24, xUnit: 'mo' };
    if (ageMonths <= 60) return { minX: 24, maxX: 60, xUnit: 'mo' };
    return { minX: 60, maxX: 228, xUnit: 'mo' };
  }

  function sampleLmsAtChartX(ds, indicatorKey, x, win) {
    if (indicatorKey === 'wfa') return interpolateLms(ds.wfa, x);
    if (indicatorKey === 'hcfa') return interpolateLms(ds.hcfa, x);
    if (indicatorKey === 'wflh') {
      return win.mode === 'wfl' ? interpolateLms(ds.wfl, x) : interpolateLms(ds.wfh, x);
    }
    if (indicatorKey === 'lhfa') {
      return x < 24 ? interpolateLms(ds.lhfaL, x) : interpolateLms(ds.lhfaH, x);
    }
    if (indicatorKey === 'bfa') {
      return x < 24 ? interpolateLms(ds.bfaL, x) : interpolateLms(ds.bfaH, x);
    }
    return null;
  }

  function buildNiceTicks(minV, maxV, count) {
    var span = Math.max(1e-6, maxV - minV);
    var rough = span / count;
    var pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
    var frac = rough / pow10;
    var nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
    var step = nice * pow10;
    var start = Math.floor(minV / step) * step;
    var ticks = [];
    for (var v = start; v <= maxV + step * 0.001; v += step) {
      if (v >= minV - step * 0.001) ticks.push(Number(v.toFixed(4)));
    }
    return ticks;
  }

  function renderGrowthChartSvg(result, options) {
    var opts = options || {};
    var lang = getLang(opts.lang || (result && result.lang));
    var isEn = lang === 'en';
    var indicatorKey = opts.indicator || 'wfa';
    var curveMode = opts.curveMode === 'zscore' ? 'zscore' : 'percentiles';
    var zoom = opts.zoom || 'auto';
    var isDark = Boolean(opts.dark);

    var sex = result && result.sex === 'girls' ? 'girls' : 'boys';
    var ageMonths = result && Number.isFinite(result.ageMonths) ? result.ageMonths : 12;
    var ds = WHO_DATA[sex];
    var ind = result && result.indicators ? result.indicators[indicatorKey] : null;
    var win = pickChartWindow(indicatorKey, ageMonths, zoom);

    var curves = curveMode === 'zscore' ? ZSCORE_CURVES : PERCENTILE_CURVES;
    var bandInner = curveMode === 'zscore' ? [-1, 1] : [-1.03643, 1.03643];
    var bandOuter = curveMode === 'zscore' ? [-2, 2] : [-1.88079, 1.88079];

    var W = 680;
    var H = 390;
    var pad = { left: 58, right: 54, top: 34, bottom: 48 };
    var plotW = W - pad.left - pad.right;
    var plotH = H - pad.top - pad.bottom;

    // Sample curve points across X window (splitting cleanly at 24m if crossing L->H boundary)
    var xs = [];
    var totalSteps = 84;
    for (var s = 0; s <= totalSteps; s++) {
      xs.push(win.minX + ((win.maxX - win.minX) * s) / totalSteps);
    }

    var minY = Infinity;
    var maxY = -Infinity;
    var curvePoints = curves.map(function (c) {
      var pts = xs.map(function (x) {
        var lms = sampleLmsAtChartX(ds, indicatorKey, x, win);
        var y = lmsValueAtZ(lms[0], lms[1], lms[2], c.z);
        if (Number.isFinite(y)) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        return { x: x, y: y };
      });
      return { meta: c, pts: pts };
    });

    // Include patient point in Y bounds if inside X window
    var showPatient = ind && ind.applicable && ind.x >= win.minX && ind.x <= win.maxX;
    if (showPatient) {
      if (ind.value < minY) minY = ind.value;
      if (ind.value > maxY) maxY = ind.value;
    }

    var yPad = (maxY - minY) * 0.08 || 1;
    minY = Math.max(0, minY - yPad);
    maxY = maxY + yPad;

    function sx(x) { return pad.left + ((x - win.minX) / (win.maxX - win.minX)) * plotW; }
    function sy(y) { return pad.top + plotH - ((y - minY) / (maxY - minY)) * plotH; }

    function buildBandPath(zLow, zHigh) {
      var upper = [];
      var lower = [];
      for (var i = 0; i < xs.length; i++) {
        var lms = sampleLmsAtChartX(ds, indicatorKey, xs[i], win);
        var yH = lmsValueAtZ(lms[0], lms[1], lms[2], zHigh);
        var yL = lmsValueAtZ(lms[0], lms[1], lms[2], zLow);
        upper.push((i === 0 ? 'M' : 'L') + sx(xs[i]).toFixed(1) + ',' + sy(yH).toFixed(1));
        lower.unshift('L' + sx(xs[i]).toFixed(1) + ',' + sy(yL).toFixed(1));
      }
      return upper.join(' ') + ' ' + lower.join(' ') + ' Z';
    }

    function buildLinePath(pts) {
      var out = [];
      var broke = false;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (!Number.isFinite(p.y)) { broke = true; continue; }
        var isJump = (indicatorKey === 'lhfa' || indicatorKey === 'bfa') && win.minX < 24 && win.maxX > 24 && i > 0 && pts[i - 1].x < 24 && p.x >= 24;
        var cmd = (i === 0 || broke || isJump) ? 'M' : 'L';
        out.push(cmd + sx(p.x).toFixed(1) + ',' + sy(p.y).toFixed(1));
        broke = false;
      }
      return out.join(' ');
    }

    var bg = isDark ? '#0f172a' : '#ffffff';
    var plotBg = isDark ? '#111c2f' : '#f8fbfb';
    var gridColor = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.09)';
    var axisColor = isDark ? '#64748b' : '#94a3b8';
    var textColor = isDark ? '#e2e8f0' : '#0f172a';
    var mutedColor = isDark ? '#94a3b8' : '#475569';
    var outerBandFill = isDark ? 'rgba(20,184,166,0.08)' : 'rgba(13,148,136,0.07)';
    var innerBandFill = isDark ? 'rgba(20,184,166,0.14)' : 'rgba(13,148,136,0.13)';
    var medianColor = isDark ? '#2dd4bf' : '#0f766e';
    var pointColor = isDark ? '#38bdf8' : '#0284c7';
    var badgeBg = isDark ? '#1e293b' : '#0f172a';
    var badgeText = '#f8fafc';

    // X ticks
    var xSpan = win.maxX - win.minX;
    var xStep = win.xUnit === 'cm' ? 10 : (xSpan <= 24 ? 3 : xSpan <= 60 ? 6 : xSpan <= 120 ? 12 : 24);
    var xTicks = [];
    for (var tx = Math.ceil(win.minX / xStep) * xStep; tx <= win.maxX; tx += xStep) {
      xTicks.push(tx);
    }
    var yTicks = buildNiceTicks(minY, maxY, 6);

    var useYears = win.xUnit === 'mo' && win.maxX > 60;
    var xAxisTitle = win.xUnit === 'cm'
      ? (win.mode === 'wfl'
          ? (isEn ? 'Recumbent length (cm)' : 'Longitud en decúbito (cm)')
          : (isEn ? 'Standing height (cm)' : 'Talla de pie (cm)'))
      : (useYears
          ? (isEn ? 'Age (years)' : 'Edad (años)')
          : (isEn ? 'Age (months)' : 'Edad (meses)'));

    var titleMap = {
      wfa: isEn ? 'Weight-for-age' : 'Peso para la edad',
      lhfa: isEn ? 'Length / Height-for-age' : 'Longitud / Talla para la edad',
      bfa: isEn ? 'BMI-for-age' : 'IMC para la edad',
      hcfa: isEn ? 'Head circumference-for-age' : 'Perímetro cefálico para la edad',
      wflh: win.mode === 'wfl'
        ? (isEn ? 'Weight-for-length' : 'Peso para la longitud')
        : (isEn ? 'Weight-for-height' : 'Peso para la talla')
    };
    var yAxisUnit = indicatorKey === 'wfa' || indicatorKey === 'wflh'
      ? 'kg'
      : indicatorKey === 'bfa' ? 'kg/m²' : 'cm';
    var sexLabel = sex === 'girls' ? (isEn ? 'Girls' : 'Niñas') : (isEn ? 'Boys' : 'Niños');
    var chartTitle = titleMap[indicatorKey] + ' · ' + sexLabel + ' (' + (isEn ? 'WHO' : 'OMS') + ')';

    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + escapeXml(chartTitle) + '" class="ped-chart-svg">');
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="12" fill="' + bg + '"/>');
    parts.push('<text x="' + pad.left + '" y="21" font-family="Inter,system-ui,sans-serif" font-size="13" font-weight="700" fill="' + textColor + '">' + escapeXml(chartTitle) + '</text>');
    parts.push('<text x="' + (W - pad.right) + '" y="21" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="10.5" fill="' + mutedColor + '">' + escapeXml(curveMode === 'zscore' ? (isEn ? 'Z-scores (SD)' : 'Puntajes Z (DE)') : (isEn ? 'Percentiles (P3–P97)' : 'Percentiles (P3–P97)')) + '</text>');

    parts.push('<rect x="' + pad.left + '" y="' + pad.top + '" width="' + plotW + '" height="' + plotH + '" fill="' + plotBg + '" stroke="' + gridColor + '"/>');

    // Gridlines
    yTicks.forEach(function (tv) {
      var py = sy(tv);
      parts.push('<line x1="' + pad.left + '" y1="' + py.toFixed(1) + '" x2="' + (pad.left + plotW) + '" y2="' + py.toFixed(1) + '" stroke="' + gridColor + '" stroke-dasharray="3 3"/>');
      parts.push('<text x="' + (pad.left - 8) + '" y="' + (py + 3.5).toFixed(1) + '" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="10.5" fill="' + mutedColor + '">' + escapeXml(fmtNum(tv, tv < 20 && yAxisUnit === 'kg/m²' ? 0 : (maxY - minY < 10 ? 1 : 0), lang)) + '</text>');
    });

    xTicks.forEach(function (txVal) {
      var px = sx(txVal);
      var lbl = useYears ? String(Math.round((txVal / 12) * 10) / 10) : String(txVal);
      parts.push('<line x1="' + px.toFixed(1) + '" y1="' + pad.top + '" x2="' + px.toFixed(1) + '" y2="' + (pad.top + plotH) + '" stroke="' + gridColor + '" stroke-dasharray="3 3"/>');
      parts.push('<text x="' + px.toFixed(1) + '" y="' + (pad.top + plotH + 17) + '" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" fill="' + mutedColor + '">' + escapeXml(lbl) + '</text>');
    });

    // Shaded normal bands
    parts.push('<path d="' + buildBandPath(bandOuter[0], bandOuter[1]) + '" fill="' + outerBandFill + '"/>');
    parts.push('<path d="' + buildBandPath(bandInner[0], bandInner[1]) + '" fill="' + innerBandFill + '"/>');

    // Optional vertical divider at 24 months (L->H switch)
    if ((indicatorKey === 'lhfa' || indicatorKey === 'bfa') && win.minX < 24 && win.maxX > 24) {
      var x24 = sx(24);
      parts.push('<line x1="' + x24.toFixed(1) + '" y1="' + pad.top + '" x2="' + x24.toFixed(1) + '" y2="' + (pad.top + plotH) + '" stroke="' + axisColor + '" stroke-width="1" stroke-dasharray="4 2"/>');
      parts.push('<text x="' + (x24 + 4).toFixed(1) + '" y="' + (pad.top + 12) + '" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="' + mutedColor + '">' + (isEn ? '24m: L → H' : '24m: Long → Talla') + '</text>');
    }

    // Curves & right-margin labels
    var lastLabels = [];
    curvePoints.forEach(function (cp) {
      var meta = cp.meta;
      var stroke = meta.z === 0 ? medianColor : meta.color;
      var dashAttr = meta.dash ? ' stroke-dasharray="' + meta.dash + '"' : '';
      parts.push('<path d="' + buildLinePath(cp.pts) + '" fill="none" stroke="' + stroke + '" stroke-width="' + meta.width + '"' + dashAttr + ' stroke-linecap="round"/>');
      var endPt = cp.pts[cp.pts.length - 1];
      if (Number.isFinite(endPt.y)) {
        lastLabels.push({ y: sy(endPt.y), key: meta.key, color: stroke, bold: meta.z === 0 });
      }
    });

    // De-conflict right labels
    lastLabels.sort(function (a, b) { return a.y - b.y; });
    for (var li = 1; li < lastLabels.length; li++) {
      if (lastLabels[li].y - lastLabels[li - 1].y < 12) {
        lastLabels[li].y = lastLabels[li - 1].y + 12;
      }
    }
    lastLabels.forEach(function (lbl) {
      var ly = Math.max(pad.top + 8, Math.min(pad.top + plotH - 4, lbl.y + 3.5));
      parts.push('<text x="' + (pad.left + plotW + 6) + '" y="' + ly.toFixed(1) + '" font-family="JetBrains Mono,monospace" font-size="10.5" font-weight="' + (lbl.bold ? '700' : '600') + '" fill="' + lbl.color + '">' + escapeXml(lbl.key) + '</text>');
    });

    // Axes border
    parts.push('<line x1="' + pad.left + '" y1="' + (pad.top + plotH) + '" x2="' + (pad.left + plotW) + '" y2="' + (pad.top + plotH) + '" stroke="' + axisColor + '" stroke-width="1.2"/>');
    parts.push('<line x1="' + pad.left + '" y1="' + pad.top + '" x2="' + pad.left + '" y2="' + (pad.top + plotH) + '" stroke="' + axisColor + '" stroke-width="1.2"/>');

    // Axis titles
    parts.push('<text x="' + (pad.left + plotW / 2) + '" y="' + (H - 12) + '" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="600" fill="' + mutedColor + '">' + escapeXml(xAxisTitle) + '</text>');
    parts.push('<text transform="translate(16,' + (pad.top + plotH / 2) + ') rotate(-90)" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="600" fill="' + mutedColor + '">' + escapeXml(yAxisUnit) + '</text>');

    // Patient marker + callout
    if (showPatient) {
      var pxP = sx(ind.x);
      var pyP = Math.max(pad.top, Math.min(pad.top + plotH, sy(ind.value)));
      parts.push('<line x1="' + pxP.toFixed(1) + '" y1="' + pad.top + '" x2="' + pxP.toFixed(1) + '" y2="' + (pad.top + plotH) + '" stroke="' + pointColor + '" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.7"/>');
      parts.push('<line x1="' + pad.left + '" y1="' + pyP.toFixed(1) + '" x2="' + (pad.left + plotW) + '" y2="' + pyP.toFixed(1) + '" stroke="' + pointColor + '" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.7"/>');
      parts.push('<circle cx="' + pxP.toFixed(1) + '" cy="' + pyP.toFixed(1) + '" r="9" fill="' + pointColor + '" opacity="0.22"/>');
      parts.push('<circle cx="' + pxP.toFixed(1) + '" cy="' + pyP.toFixed(1) + '" r="5" fill="' + pointColor + '" stroke="' + bg + '" stroke-width="2"/>');

      var calloutText = fmtNum(ind.value, ind.decimals, lang) + ' ' + ind.unit + ' · ' + ind.percentileLabel + ' (Z ' + fmtSigned(ind.z, 2, lang) + ')';
      var boxW = Math.max(166, calloutText.length * 6.5 + 18);
      var boxH = 24;
      var placeLeft = pxP > pad.left + plotW * 0.65;
      var bx = placeLeft ? pxP - boxW - 12 : pxP + 12;
      bx = Math.max(pad.left + 4, Math.min(pad.left + plotW - boxW - 4, bx));
      var by = pyP - boxH - 10;
      if (by < pad.top + 4) by = Math.min(pad.top + plotH - boxH - 4, pyP + 12);
      parts.push('<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + boxW.toFixed(1) + '" height="' + boxH + '" rx="6" fill="' + badgeBg + '" opacity="0.94"/>');
      parts.push('<text x="' + (bx + boxW / 2).toFixed(1) + '" y="' + (by + 15.5).toFixed(1) + '" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" font-weight="600" fill="' + badgeText + '">' + escapeXml(calloutText) + '</text>');
    } else {
      var emptyMsg = ind && ind.note
        ? ind.note
        : (isEn ? 'Enter measurement to plot patient point' : 'Ingresá la medición para graficar al paciente');
      parts.push('<text x="' + (pad.left + plotW / 2) + '" y="' + (pad.top + plotH / 2) + '" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="600" fill="' + mutedColor + '">' + escapeXml(emptyMsg) + '</text>');
    }

    parts.push('</svg>');
    return parts.join('');
  }

  function initDom() {
    if (typeof document === 'undefined') return;
    var form = document.getElementById('ped-form');
    if (!form || !WHO_DATA) return;

    var lang = getLang();
    var isEn = lang === 'en';
    var state = {
      sex: 'boys',
      ageMode: 'ym',
      chartIndicator: 'wfa',
      curveMode: 'percentiles',
      zoom: 'auto',
      lastResult: null,
      lastSvg: ''
    };

    var sexBtns = document.querySelectorAll('[data-ped-sex]');
    var ageModeBtns = document.querySelectorAll('[data-ped-age-mode]');
    var groupYm = document.getElementById('ped-age-ym');
    var groupDates = document.getElementById('ped-age-dates');
    var yearsIn = document.getElementById('ped-years');
    var monthsIn = document.getElementById('ped-months');
    var dobIn = document.getElementById('ped-dob');
    var measIn = document.getElementById('ped-meas-date');
    var ageSummaryEl = document.getElementById('ped-age-summary');

    var weightIn = document.getElementById('ped-weight');
    var weightUnit = document.getElementById('ped-weight-unit');
    var heightIn = document.getElementById('ped-height');
    var heightUnit = document.getElementById('ped-height-unit');
    var postureSel = document.getElementById('ped-posture');
    var hcIn = document.getElementById('ped-hc');
    var hcUnit = document.getElementById('ped-hc-unit');

    var cardsMount = document.getElementById('ped-cards-mount');
    var errorEl = document.getElementById('ped-error');
    var postureNoteEl = document.getElementById('ped-posture-note');
    var chartMount = document.getElementById('ped-chart-mount');
    var chartTabs = document.querySelectorAll('[data-ped-chart]');
    var curveBtns = document.querySelectorAll('[data-ped-curve]');
    var zoomSel = document.getElementById('ped-zoom');
    var downloadBtn = document.getElementById('ped-download-svg');
    var copyBtn = document.getElementById('ped-copy-summary');

    // Default dates for date mode (12 months ago -> today UTC)
    var today = new Date();
    var todayIso = today.toISOString().slice(0, 10);
    var oneYearAgo = new Date(Date.UTC(today.getUTCFullYear() - 1, today.getUTCMonth(), today.getUTCDate()));
    if (measIn && !measIn.value) measIn.value = todayIso;
    if (dobIn && !dobIn.value) dobIn.value = oneYearAgo.toISOString().slice(0, 10);

    function currentAgeMonths() {
      if (state.ageMode === 'dates') {
        var ageInfo = computeAgeFromDates(dobIn ? dobIn.value : '', measIn ? measIn.value : '');
        if (!ageInfo || ageInfo.error) return ageInfo;
        return ageInfo.months;
      }
      var y = parseNum(yearsIn ? yearsIn.value : '');
      var m = parseNum(monthsIn ? monthsIn.value : '');
      if (y === null && m === null) return null;
      return (y || 0) * 12 + (m || 0);
    }

    function readMetric(inputEl, unitSel, factor) {
      var val = parseNum(inputEl ? inputEl.value : '');
      if (val === null || val <= 0) return NaN;
      if (unitSel && (unitSel.value === 'lb' || unitSel.value === 'in')) {
        return val * factor;
      }
      return val;
    }

    function toneClass(tone) {
      if (tone === 'ok') return 'status-badge--ok';
      if (tone === 'warn') return 'status-badge--warn';
      if (tone === 'danger') return 'status-badge--danger';
      return 'status-badge--info';
    }

    function buildZBarHtml(z) {
      if (!Number.isFinite(z)) return '';
      var clamped = Math.max(-3.2, Math.min(3.2, z));
      var pct = ((clamped + 3.2) / 6.4) * 100;
      return '<div class="ped-z-bar" aria-hidden="true">'
        + '<span class="ped-z-bar__normal"></span>'
        + '<span class="ped-z-bar__marker" style="left:' + pct.toFixed(1) + '%"></span>'
        + '</div>'
        + '<div class="ped-z-scale" aria-hidden="true"><span>−3 DE</span><span>0</span><span>+3 DE</span></div>';
    }

    function renderCards(res) {
      if (!cardsMount) return;
      var order = ['wfa', 'lhfa', 'bfa', 'hcfa', 'wflh'];
      var html = '';
      order.forEach(function (k) {
        var ind = res.indicators[k];
        if (!ind) return;
        if (!ind.applicable) {
          html += '<div class="ped-ind-card is-muted">'
            + '<div class="ped-ind-card__head"><span class="ped-ind-card__title">' + ind.title + '</span></div>'
            + '<div class="ped-ind-card__na">' + (ind.note || ind.reason || '—') + '</div>'
            + '</div>';
          return;
        }
        var interp = ind.interpretation;
        html += '<div class="ped-ind-card' + (state.chartIndicator === k ? ' is-selected' : '') + '" data-select-chart="' + k + '" role="button" tabindex="0">'
          + '<div class="ped-ind-card__head">'
          + '<span class="ped-ind-card__title">' + ind.title + '</span>'
          + '<span class="status-badge ' + toneClass(interp.tone) + '">' + interp.label + '</span>'
          + '</div>'
          + '<div class="ped-ind-card__main">'
          + '<span class="ped-ind-card__pct">' + ind.percentileLabel + '</span>'
          + '<span class="ped-ind-card__z">Z ' + fmtSigned(ind.z, 2, lang) + '</span>'
          + '</div>'
          + '<div class="ped-ind-card__meta">'
          + '<span>' + fmtNum(ind.value, ind.decimals, lang) + ' ' + ind.unit + '</span>'
          + '<span>P50: ' + fmtNum(ind.p50, ind.decimals, lang) + ' ' + ind.unit + '</span>'
          + '</div>'
          + buildZBarHtml(ind.z)
          + '<div class="ped-ind-card__source">' + ind.source + ' · P3 ' + fmtNum(ind.p3, ind.decimals, lang) + ' – P97 ' + fmtNum(ind.p97, ind.decimals, lang) + '</div>'
          + '</div>';
      });
      cardsMount.innerHTML = html;

      cardsMount.querySelectorAll('[data-select-chart]').forEach(function (card) {
        function select() {
          state.chartIndicator = card.dataset.selectChart;
          syncChartTabs();
          renderChart();
          renderCards(state.lastResult);
        }
        card.addEventListener('click', select);
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); }
        });
      });
    }

    function syncChartTabs() {
      chartTabs.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.pedChart === state.chartIndicator));
      });
    }

    function renderChart() {
      if (!chartMount || !state.lastResult) return;
      var isDark = document.documentElement.dataset.theme === 'dark';
      var svg = renderGrowthChartSvg(state.lastResult, {
        indicator: state.chartIndicator,
        curveMode: state.curveMode,
        zoom: state.zoom,
        lang: lang,
        dark: isDark
      });
      state.lastSvg = svg;
      chartMount.innerHTML = svg;
    }

    function buildClinicalSummary(res) {
      if (!res || !res.valid) return '';
      var lines = [];
      var y = Math.floor(res.ageMonths / 12);
      var m = res.ageMonths - y * 12;
      lines.push(
        (isEn ? 'CalcFisio — WHO Pediatric Growth Summary' : 'CalcFisio — Resumen Pediátrico OMS')
      );
      lines.push(
        (isEn ? 'Sex: ' : 'Sexo: ') + (res.sex === 'girls' ? (isEn ? 'Girl' : 'Niña') : (isEn ? 'Boy' : 'Niño'))
        + ' | ' + (isEn ? 'Age: ' : 'Edad: ') + y + (isEn ? ' y ' : ' a ') + fmtNum(m, 1, lang) + (isEn ? ' mo' : ' m')
        + ' (' + fmtNum(res.ageMonths, 1, lang) + (isEn ? ' mo' : ' m') + ')'
      );
      ['wfa', 'lhfa', 'bfa', 'hcfa', 'wflh'].forEach(function (k) {
        var ind = res.indicators[k];
        if (ind && ind.applicable) {
          lines.push(
            '- ' + ind.title + ': ' + fmtNum(ind.value, ind.decimals, lang) + ' ' + ind.unit
            + ' | ' + ind.percentileLabel
            + ' | Z ' + fmtSigned(ind.z, 2, lang)
            + ' | ' + ind.interpretation.label
          );
        }
      });
      lines.push(isEn ? 'Source: WHO 2006/2007 LMS (educational use).' : 'Fuente: OMS 2006/2007 LMS (uso educativo).');
      return lines.join('\n');
    }

    function recalculate() {
      var ageVal = currentAgeMonths();
      if (ageVal && ageVal.error === 'negative_age') {
        if (errorEl) {
          errorEl.hidden = false;
          errorEl.textContent = isEn ? 'Measurement date must be on or after birth date.' : 'La fecha de control debe ser igual o posterior a la fecha de nacimiento.';
        }
        return;
      }
      if (ageVal === null || !Number.isFinite(ageVal) || ageVal < 0 || ageVal > 228) {
        if (errorEl) {
          errorEl.hidden = false;
          errorEl.textContent = isEn ? 'Enter a valid age between 0 and 19 years (0–228 months).' : 'Ingresá una edad válida entre 0 y 19 años (0–228 meses).';
        }
        return;
      }
      if (errorEl) errorEl.hidden = true;

      var yFloor = Math.floor(ageVal / 12);
      var mRem = ageVal - yFloor * 12;
      if (ageSummaryEl) {
        ageSummaryEl.textContent = (isEn ? 'Exact age: ' : 'Edad exacta: ')
          + fmtNum(ageVal, 1, lang) + (isEn ? ' mo' : ' meses')
          + ' (' + yFloor + (isEn ? ' y ' : ' a ') + fmtNum(mRem, 1, lang) + (isEn ? ' mo)' : ' m)')
          + ' · ' + (ageVal < 24 ? (isEn ? 'Recumbent length (<24m)' : 'Longitud en decúbito (<24m)') : (isEn ? 'Standing height (≥24m)' : 'Talla de pie (≥24m)'));
      }

      var weightKg = readMetric(weightIn, weightUnit, KG_PER_LB);
      var lhCm = readMetric(heightIn, heightUnit, CM_PER_IN);
      var hcCm = readMetric(hcIn, hcUnit, CM_PER_IN);

      var res = evaluatePediatricGrowth({
        sex: state.sex,
        ageMonths: ageVal,
        weightKg: weightKg,
        lengthHeightCm: lhCm,
        measureMode: postureSel ? postureSel.value : 'auto',
        headCircCm: hcCm,
        lang: lang
      });
      state.lastResult = res;

      if (postureNoteEl) {
        if (res.lengthHeight && res.lengthHeight.adjustmentCm !== 0) {
          postureNoteEl.hidden = false;
          var adj = fmtSigned(res.lengthHeight.adjustmentCm, 1, lang);
          postureNoteEl.textContent = isEn
            ? 'WHO posture adjustment applied: ' + adj + ' cm (standardized to ' + fmtNum(res.lengthHeight.stdCm, 1, lang) + ' cm).'
            : 'Ajuste OMS de postura aplicado: ' + adj + ' cm (estandarizado a ' + fmtNum(res.lengthHeight.stdCm, 1, lang) + ' cm).';
        } else {
          postureNoteEl.hidden = true;
        }
      }

      // If current chart indicator became inapplicable due to age > 10y or > 5y, switch gracefully
      if (!res.indicators[state.chartIndicator] || !res.indicators[state.chartIndicator].applicable) {
        var fallback = res.indicators.wfa.applicable ? 'wfa' : (res.indicators.lhfa.applicable ? 'lhfa' : 'bfa');
        if (ageVal > 120 && (state.chartIndicator === 'wfa' || state.chartIndicator === 'hcfa' || state.chartIndicator === 'wflh')) {
          state.chartIndicator = fallback;
          syncChartTabs();
        } else if (ageVal > 60 && (state.chartIndicator === 'hcfa' || state.chartIndicator === 'wflh')) {
          state.chartIndicator = fallback;
          syncChartTabs();
        }
      }

      renderCards(res);
      renderChart();
    }

    sexBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.sex = btn.dataset.pedSex === 'girls' ? 'girls' : 'boys';
        sexBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        recalculate();
      });
    });

    ageModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ageMode = btn.dataset.pedAgeMode === 'dates' ? 'dates' : 'ym';
        ageModeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        if (groupYm) groupYm.hidden = state.ageMode !== 'ym';
        if (groupDates) groupDates.hidden = state.ageMode !== 'dates';
        recalculate();
      });
    });

    document.querySelectorAll('[data-ped-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ageMode = 'ym';
        ageModeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pedAgeMode === 'ym')); });
        if (groupYm) groupYm.hidden = false;
        if (groupDates) groupDates.hidden = true;

        var totalM = Number(btn.dataset.ageMonths || 0);
        if (yearsIn) yearsIn.value = String(Math.floor(totalM / 12));
        if (monthsIn) monthsIn.value = String(totalM % 12);
        if (weightUnit) weightUnit.value = 'kg';
        if (heightUnit) heightUnit.value = 'cm';
        if (hcUnit) hcUnit.value = 'cm';
        if (weightIn) weightIn.value = btn.dataset.weight || '';
        if (heightIn) heightIn.value = btn.dataset.height || '';
        if (hcIn) hcIn.value = btn.dataset.hc || '';
        if (postureSel) postureSel.value = 'auto';
        if (btn.dataset.sex) {
          state.sex = btn.dataset.sex === 'girls' ? 'girls' : 'boys';
          sexBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pedSex === state.sex)); });
        }
        state.zoom = 'auto';
        if (zoomSel) zoomSel.value = 'auto';
        recalculate();
      });
    });

    chartTabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.chartIndicator = btn.dataset.pedChart;
        syncChartTabs();
        renderChart();
        if (state.lastResult) renderCards(state.lastResult);
      });
    });

    curveBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.curveMode = btn.dataset.pedCurve === 'zscore' ? 'zscore' : 'percentiles';
        curveBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        renderChart();
      });
    });

    if (zoomSel) {
      zoomSel.addEventListener('change', function () {
        state.zoom = zoomSel.value || 'auto';
        renderChart();
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        if (!state.lastSvg) return;
        var blob = new Blob([state.lastSvg], { type: 'image/svg+xml;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'calcfisio-oms-' + state.chartIndicator + '-' + state.sex + '.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var summary = buildClinicalSummary(state.lastResult);
        if (UTILS && typeof UTILS.copyToClipboard === 'function') {
          UTILS.copyToClipboard(summary, copyBtn);
        }
      });
    }

    function stepField(fieldKey, dir) {
      var ds = WHO_DATA[state.sex];
      var ageM = currentAgeMonths();
      var validAge = (typeof ageM === 'number' && Number.isFinite(ageM)) ? Math.max(0, Math.min(228, ageM)) : 12;

      if (fieldKey === 'weight' && weightIn) {
        var wu = weightUnit ? weightUnit.value : 'kg';
        var curW = parseNum(weightIn.value);
        if (curW === null || curW <= 0) {
          var seedW = validAge <= 120 ? interpolateLms(ds.wfa, validAge)[1] : 35;
          curW = wu === 'lb' ? seedW / KG_PER_LB : seedW;
        }
        var wStep = wu === 'lb' ? 0.5 : (((dir > 0 && curW < 15) || (dir < 0 && curW <= 15)) ? 0.1 : 0.5);
        var wNext = wu === 'lb'
          ? Math.max(1, Math.min(330, curW + dir * wStep))
          : Math.max(0.5, Math.min(150, curW + dir * wStep));
        var wDec = (Math.abs(curW * 100 - Math.round(curW * 10) * 10) > 0.01 && wStep === 0.1) ? 2 : 1;
        weightIn.value = String(Number(wNext.toFixed(wDec)));
      } else if (fieldKey === 'height' && heightIn) {
        var hu = heightUnit ? heightUnit.value : 'cm';
        var curH = parseNum(heightIn.value);
        if (curH === null || curH <= 0) {
          var seedH = interpolateLms(validAge < 24 ? ds.lhfaL : ds.lhfaH, validAge)[1];
          curH = hu === 'in' ? seedH / CM_PER_IN : seedH;
        }
        var hStep = hu === 'in' ? 0.2 : 0.5;
        var hNext = hu === 'in'
          ? Math.max(14, Math.min(83, curH + dir * hStep))
          : Math.max(35, Math.min(210, curH + dir * hStep));
        heightIn.value = String(Number(hNext.toFixed(1)));
      } else if (fieldKey === 'hc' && hcIn) {
        var hcu = hcUnit ? hcUnit.value : 'cm';
        var curHc = parseNum(hcIn.value);
        if (curHc === null || curHc <= 0) {
          var seedHc = validAge <= 60 ? interpolateLms(ds.hcfa, validAge)[1] : 45;
          curHc = hcu === 'in' ? seedHc / CM_PER_IN : seedHc;
        }
        var hcStep = hcu === 'in' ? 0.1 : 0.2;
        var hcNext = hcu === 'in'
          ? Math.max(10, Math.min(26, curHc + dir * hcStep))
          : Math.max(25, Math.min(65, curHc + dir * hcStep));
        hcIn.value = String(Number(hcNext.toFixed(1)));
      } else if (fieldKey === 'years' && yearsIn) {
        var curY = Math.round(parseNum(yearsIn.value) || 0);
        var nextY = Math.max(0, Math.min(19, curY + dir));
        yearsIn.value = String(nextY);
        if (nextY === 19 && monthsIn) monthsIn.value = '0';
      } else if (fieldKey === 'months' && monthsIn) {
        var yVal = Math.round(parseNum(yearsIn ? yearsIn.value : '0') || 0);
        var mVal = Math.round(parseNum(monthsIn.value) || 0) + dir;
        if (mVal >= 12) {
          if (yVal < 19) { yVal += 1; mVal = 0; } else { mVal = 0; }
        } else if (mVal < 0) {
          if (yVal > 0) { yVal -= 1; mVal = 11; } else { mVal = 0; }
        }
        if (yearsIn) yearsIn.value = String(yVal);
        monthsIn.value = String(mVal);
      }
      recalculate();
    }

    document.querySelectorAll('[data-ped-step]').forEach(function (btn) {
      var holdTimer = null;
      var repeatTimer = null;
      var didHold = false;
      var key = btn.dataset.pedStep;
      var dir = Number(btn.dataset.dir || 1);

      function clearTimers() {
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        if (repeatTimer) { clearInterval(repeatTimer); repeatTimer = null; }
      }

      btn.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        didHold = false;
        clearTimers();
        holdTimer = setTimeout(function () {
          didHold = true;
          stepField(key, dir);
          repeatTimer = setInterval(function () { stepField(key, dir); }, 85);
        }, 380);
      });

      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
        btn.addEventListener(ev, clearTimers);
      });

      btn.addEventListener('click', function () {
        if (didHold) {
          didHold = false;
          return;
        }
        stepField(key, dir);
      });
    });

    form.addEventListener('input', recalculate);
    form.addEventListener('change', recalculate);

    // Re-render SVG cleanly when toggling light/dark theme
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () {
        if (state.lastResult) renderChart();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    recalculate();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDom);
    } else {
      initDom();
    }
  }

  return {
    erf: erf,
    normalCdf: normalCdf,
    interpolateLms: interpolateLms,
    lmsValueAtZ: lmsValueAtZ,
    computeWhoZScore: computeWhoZScore,
    computeAgeFromDates: computeAgeFromDates,
    standardizeLengthHeight: standardizeLengthHeight,
    evaluatePediatricGrowth: evaluatePediatricGrowth,
    renderGrowthChartSvg: renderGrowthChartSvg
  };
});
