/**
 * CalcFisio — Calculadora Simplificada de Dosis Pediátrica (Peso / Edad / Talla → mL/toma)
 * Calcula rango Mínimo, Recomendado y Máximo (con tope de seguridad de adulto),
 * estimación de peso P50 OMS por edad o talla, frecuencia destacada y frascos.
 *
 * Compatible con navegador (window.CalcFisioPediatriaDosis) y Node.js (UMD).
 */
(function (root, factory) {
  var utils = null;
  var whoData = null;
  if (typeof module !== 'undefined' && module.exports) {
    try { utils = require('./calc-utils.js'); } catch (_) {}
    try { whoData = require('./who-lms-data.js'); } catch (_) {}
  }
  if (!utils && root && root.CalcFisioUtils) utils = root.CalcFisioUtils;
  if (!whoData && root && root.CalcFisioWhoLms) whoData = root.CalcFisioWhoLms;

  var api = factory(utils, whoData);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalcFisioPediatriaDosis = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (UTILS, WHO_DATA) {
  'use strict';

  var KG_PER_LB = 0.45359237;
  var CM_PER_IN = 2.54;

  var DRUG_PRESETS = {
    amox_alta: {
      id: 'amox_alta',
      es: 'Amoxicilina (dosis alta — OMA / neumonía)',
      en: 'Amoxicillin (high-dose — AOM / CAP)',
      doseMode: 'per_day',
      minMgKg: 80,
      recMgKg: 85,
      maxMgKg: 90,
      doseMgKg: 85,
      intervalHours: 12,
      concMg: 500,
      concMl: 5,
      maxDailyMg: 3000,
      maxSingleMg: 1500,
      days: 7,
      daysRangeEs: '7–10 días',
      daysRangeEn: '7–10 days',
      presentations: [[500, 5, '500/5 mL'], [400, 5, '400/5 mL'], [250, 5, '250/5 mL']],
      noteEs: '80–90 mg/kg/día repartido cada 12 hs (tope habitual 3000 mg/día).',
      noteEn: '80–90 mg/kg/day divided q12h (typical ceiling 3000 mg/day).'
    },
    amox_std: {
      id: 'amox_std',
      es: 'Amoxicilina (dosis estándar)',
      en: 'Amoxicillin (standard)',
      doseMode: 'per_day',
      minMgKg: 40,
      recMgKg: 45,
      maxMgKg: 50,
      doseMgKg: 45,
      intervalHours: 8,
      concMg: 250,
      concMl: 5,
      maxDailyMg: 1500,
      maxSingleMg: 500,
      days: 7,
      daysRangeEs: '7 días',
      daysRangeEn: '7 days',
      presentations: [[250, 5, '250/5 mL'], [500, 5, '500/5 mL'], [125, 5, '125/5 mL']],
      noteEs: '40–50 mg/kg/día repartido cada 8 hs (máx. 1500 mg/día en cuadros leves/moderados).',
      noteEn: '40–50 mg/kg/day divided q8h (typical max 1500 mg/day for mild–moderate infections).'
    },
    amox_clav: {
      id: 'amox_clav',
      es: 'Amoxicilina / Clavulánico (base amox.)',
      en: 'Amoxicillin / Clavulanate (amox. base)',
      doseMode: 'per_day',
      minMgKg: 45,
      recMgKg: 80,
      maxMgKg: 90,
      doseMgKg: 80,
      intervalHours: 12,
      concMg: 400,
      concMl: 5,
      maxDailyMg: 3000,
      maxSingleMg: 1500,
      days: 7,
      daysRangeEs: '7 días',
      daysRangeEn: '7 days',
      presentations: [[400, 5, '400/57 · 5 mL'], [600, 5, '600/42.9 · 5 mL'], [250, 5, '250/62.5 · 5 mL']],
      noteEs: 'Calculado sobre amoxicilina. Verificar relación 7:1 o 14:1 para reducir diarrea.',
      noteEn: 'Calculated on the amoxicillin component. Verify 7:1 or 14:1 ratio to reduce GI upset.'
    },
    paracetamol: {
      id: 'paracetamol',
      es: 'Paracetamol (antitérmico / analgésico)',
      en: 'Acetaminophen / Paracetamol',
      doseMode: 'per_dose',
      minMgKg: 10,
      recMgKg: 12.5,
      maxMgKg: 15,
      doseMgKg: 12.5,
      intervalHours: 6,
      concMg: 160,
      concMl: 5,
      maxDailyMg: 4000,
      maxSingleMg: 1000,
      days: 3,
      daysRangeEs: '3 días (según fiebre)',
      daysRangeEn: '3 days (PRN fever)',
      presentations: [[160, 5, '160/5 mL'], [120, 5, '120/5 mL'], [100, 1, '100 mg/mL']],
      noteEs: '10–15 mg/kg/toma cada 6 hs (máx. 60 mg/kg/día; absoluto 4000 mg/día).',
      noteEn: '10–15 mg/kg/dose q6h (max 60 mg/kg/day; absolute cap 4000 mg/day).'
    },
    ibuprofeno: {
      id: 'ibuprofeno',
      es: 'Ibuprofeno (≥ 6 meses)',
      en: 'Ibuprofen (≥ 6 months)',
      doseMode: 'per_dose',
      minMgKg: 5,
      recMgKg: 7.5,
      maxMgKg: 10,
      doseMgKg: 7.5,
      intervalHours: 8,
      concMg: 100,
      concMl: 5,
      maxDailyMg: 2400,
      maxSingleMg: 600,
      days: 3,
      daysRangeEs: '3 días (según fiebre)',
      daysRangeEn: '3 days (PRN fever)',
      presentations: [[100, 5, '2% (100/5 mL)'], [200, 5, '4% (200/5 mL)']],
      noteEs: 'Evitar en < 6 meses, deshidratación o varicela. 5–10 mg/kg/toma cada 6–8 hs.',
      noteEn: 'Avoid in < 6 months or dehydration. 5–10 mg/kg/dose q6–8h (cap 2400 mg/day).'
    },
    azitromicina: {
      id: 'azitromicina',
      es: 'Azitromicina',
      en: 'Azithromycin',
      doseMode: 'per_day',
      minMgKg: 10,
      recMgKg: 10,
      maxMgKg: 12,
      doseMgKg: 10,
      intervalHours: 24,
      concMg: 200,
      concMl: 5,
      maxDailyMg: 500,
      maxSingleMg: 500,
      days: 3,
      daysRangeEs: '3 días',
      daysRangeEn: '3 days',
      presentations: [[200, 5, '200/5 mL']],
      noteEs: '10 mg/kg/día (hasta 12 mg/kg/día según indicación) en 1 toma diaria (máx. 500 mg/día).',
      noteEn: '10 mg/kg/day (up to 12 mg/kg/day by indication) once daily (max 500 mg/day).'
    },
    cefalexina: {
      id: 'cefalexina',
      es: 'Cefalexina',
      en: 'Cephalexin',
      doseMode: 'per_day',
      minMgKg: 25,
      recMgKg: 40,
      maxMgKg: 50,
      doseMgKg: 40,
      intervalHours: 6,
      concMg: 250,
      concMl: 5,
      maxDailyMg: 2000,
      maxSingleMg: 500,
      days: 7,
      daysRangeEs: '7 días',
      daysRangeEn: '7 days',
      presentations: [[250, 5, '250/5 mL'], [500, 5, '500/5 mL']],
      noteEs: '25–50 mg/kg/día dividida cada 6–8 hs (tope habitual 2000 mg/día).',
      noteEn: 'Typical 25–50 mg/kg/day divided q6–8h (cap varies by indication).'
    },
    prednisona: {
      id: 'prednisona',
      es: 'Prednisona / Meprednisona VO',
      en: 'Prednisone oral liquid',
      doseMode: 'per_day',
      minMgKg: 1,
      recMgKg: 1.5,
      maxMgKg: 2,
      doseMgKg: 1.5,
      intervalHours: 24,
      concMg: 15,
      concMl: 5,
      maxDailyMg: 60,
      maxSingleMg: 60,
      days: 5,
      daysRangeEs: '3–5 días',
      daysRangeEn: '3–5 days',
      presentations: [[15, 5, '15/5 mL'], [5, 5, '5/5 mL'], [4, 1, '4 mg/mL']],
      noteEs: '1–2 mg/kg/día (habitual asma aguda; tope 60 mg/día). Verificar concentración local.',
      noteEn: '1–2 mg/kg/day (typical acute asthma burst; cap 60 mg/day). Verify local liquid strength.'
    },
    custom: {
      id: 'custom',
      es: 'Personalizado (ajustar mg/kg)',
      en: 'Custom medication',
      doseMode: 'per_day',
      minMgKg: 50,
      recMgKg: 50,
      maxMgKg: 50,
      doseMgKg: 50,
      intervalHours: 8,
      concMg: 250,
      concMl: 5,
      maxDailyMg: null,
      maxSingleMg: null,
      days: 7,
      daysRangeEs: '',
      daysRangeEn: '',
      presentations: [],
      noteEs: 'Abrí "Ajustar manualmente" para cargar dosis mg/kg, frecuencia, concentración y topes.',
      noteEn: 'Expand "Adjust manually" to set mg/kg dose, interval, concentration, and caps.'
    }
  };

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

  function fmtInput(val, dec) {
    if (UTILS && typeof UTILS.formatInputValue === 'function') {
      return UTILS.formatInputValue(val, dec);
    }
    return String(Number(val.toFixed(dec)));
  }

  function interpM(table, x) {
    if (!table || !table.rows || !table.rows.length) return NaN;
    var start = table.start;
    var step = table.step;
    var rows = table.rows;
    var idx = (x - start) / step;
    if (idx <= 0) return rows[0][1];
    if (idx >= rows.length - 1) return rows[rows.length - 1][1];
    var i0 = Math.floor(idx);
    var frac = idx - i0;
    return rows[i0][1] + (rows[i0 + 1][1] - rows[i0][1]) * frac;
  }

  function estimateWeightFromAge(ageMonths, overrideLang) {
    var lang = getLang(overrideLang);
    var isEn = lang === 'en';
    if (!Number.isFinite(ageMonths) || ageMonths < 0 || ageMonths > 228) {
      return {
        valid: false,
        error: isEn
          ? 'Enter an age between 0 and 19 years (0–228 months).'
          : 'Ingresá una edad entre 0 y 19 años (0–228 meses).'
      };
    }
    if (!WHO_DATA || !WHO_DATA.boys || !WHO_DATA.girls) {
      return {
        valid: false,
        error: isEn ? 'WHO reference tables are not loaded.' : 'Las tablas OMS no están disponibles.'
      };
    }

    var boysW;
    var girlsW;
    if (ageMonths <= 120) {
      boysW = interpM(WHO_DATA.boys.wfa, ageMonths);
      girlsW = interpM(WHO_DATA.girls.wfa, ageMonths);
    } else {
      var bBmi = interpM(WHO_DATA.boys.bfaH, ageMonths);
      var bHt = interpM(WHO_DATA.boys.lhfaH, ageMonths);
      var gBmi = interpM(WHO_DATA.girls.bfaH, ageMonths);
      var gHt = interpM(WHO_DATA.girls.lhfaH, ageMonths);
      boysW = bBmi * Math.pow(bHt / 100, 2);
      girlsW = gBmi * Math.pow(gHt / 100, 2);
    }

    var weightKg = (boysW + girlsW) / 2;
    return {
      valid: Number.isFinite(weightKg) && weightKg > 0,
      weightKg: weightKg,
      ageMonths: ageMonths,
      source: 'WHO P50'
    };
  }

  function findAgeForHeightM(lhTable, heightCm) {
    var rows = lhTable.rows;
    if (heightCm <= rows[0][1]) return lhTable.start;
    if (heightCm >= rows[rows.length - 1][1]) return lhTable.start + (rows.length - 1) * lhTable.step;
    for (var i = 0; i < rows.length - 1; i++) {
      var h0 = rows[i][1];
      var h1 = rows[i + 1][1];
      if (heightCm >= h0 && heightCm <= h1) {
        var frac = h1 > h0 ? (heightCm - h0) / (h1 - h0) : 0;
        return lhTable.start + (i + frac) * lhTable.step;
      }
    }
    return lhTable.start + (rows.length - 1) * lhTable.step;
  }

  function estimateWeightFromHeight(heightCm, overrideLang) {
    var lang = getLang(overrideLang);
    var isEn = lang === 'en';
    if (!Number.isFinite(heightCm) || heightCm < 45 || heightCm > 175) {
      return {
        valid: false,
        error: isEn
          ? 'Enter a length/height between 45 and 175 cm.'
          : 'Ingresá una longitud/talla entre 45 y 175 cm.'
      };
    }
    if (!WHO_DATA || !WHO_DATA.boys || !WHO_DATA.girls) {
      return {
        valid: false,
        error: isEn ? 'WHO reference tables are not loaded.' : 'Las tablas OMS no están disponibles.'
      };
    }

    var boysW;
    var girlsW;
    if (heightCm <= 65) {
      boysW = interpM(WHO_DATA.boys.wfl, heightCm);
      girlsW = interpM(WHO_DATA.girls.wfl, heightCm);
    } else if (heightCm <= 120) {
      boysW = interpM(WHO_DATA.boys.wfh, heightCm);
      girlsW = interpM(WHO_DATA.girls.wfh, heightCm);
    } else {
      var bAge = findAgeForHeightM(WHO_DATA.boys.lhfaH, heightCm);
      var gAge = findAgeForHeightM(WHO_DATA.girls.lhfaH, heightCm);
      var bBmi = interpM(WHO_DATA.boys.bfaH, bAge);
      var gBmi = interpM(WHO_DATA.girls.bfaH, gAge);
      boysW = bBmi * Math.pow(heightCm / 100, 2);
      girlsW = gBmi * Math.pow(heightCm / 100, 2);
    }

    var weightKg = (boysW + girlsW) / 2;
    return {
      valid: Number.isFinite(weightKg) && weightKg > 0,
      weightKg: weightKg,
      heightCm: heightCm,
      source: 'WHO P50'
    };
  }

  function calcPediatricDose(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var rawWeight = Number(input && input.weightKg);
    var weightUnit = input && input.weightUnit === 'lb' ? 'lb' : 'kg';
    var doseMode = input && input.doseMode === 'per_dose' ? 'per_dose' : 'per_day';
    var doseMgKg = Number(input && input.doseMgKg);
    var intervalHours = Number(input && input.intervalHours);
    var concMg = Number(input && input.concMg);
    var concMl = Number(input && input.concMl);
    var maxDailyMg = input && input.maxDailyMg !== undefined && input.maxDailyMg !== null && input.maxDailyMg !== ''
      ? Number(input.maxDailyMg)
      : null;
    var maxSingleMg = input && input.maxSingleMg !== undefined && input.maxSingleMg !== null && input.maxSingleMg !== ''
      ? Number(input.maxSingleMg)
      : null;
    var days = input && input.days !== undefined && input.days !== null && input.days !== ''
      ? Number(input.days)
      : 0;

    if (!Number.isFinite(rawWeight) || rawWeight <= 0) {
      return { valid: false, error: isEn ? 'Enter a valid positive weight.' : 'Ingresá un peso corporal positivo válido.' };
    }
    var weightKg = weightUnit === 'lb' ? rawWeight * KG_PER_LB : rawWeight;
    if (weightKg < 0.5 || weightKg > 150) {
      return { valid: false, error: isEn ? 'Weight must be between 0.5 and 150 kg.' : 'El peso debe estar entre 0,5 y 150 kg.' };
    }
    if (!Number.isFinite(doseMgKg) || doseMgKg <= 0) {
      return { valid: false, error: isEn ? 'Enter a valid positive dose in mg/kg.' : 'Ingresá una dosis positiva válida en mg/kg.' };
    }
    if (!Number.isFinite(intervalHours) || intervalHours <= 0 || intervalHours > 24) {
      return { valid: false, error: isEn ? 'Select a valid dosing interval (4–24 h).' : 'Seleccioná un intervalo válido (4–24 h).' };
    }
    if (!Number.isFinite(concMg) || concMg <= 0 || !Number.isFinite(concMl) || concMl <= 0) {
      return { valid: false, error: isEn ? 'Enter a valid suspension concentration (mg / mL).' : 'Ingresá una concentración válida (mg / mL).' };
    }

    var dosesPerDay = 24 / intervalHours;
    var concMgPerMl = concMg / concMl;

    var rawDailyMg = doseMode === 'per_day' ? weightKg * doseMgKg : weightKg * doseMgKg * dosesPerDay;
    var rawSingleMg = doseMode === 'per_day' ? rawDailyMg / dosesPerDay : weightKg * doseMgKg;

    var appliedDailyMg = rawDailyMg;
    var appliedSingleMg = rawSingleMg;
    var capped = false;
    var capReason = '';

    if (maxDailyMg !== null && Number.isFinite(maxDailyMg) && maxDailyMg > 0 && appliedDailyMg > maxDailyMg) {
      appliedDailyMg = maxDailyMg;
      appliedSingleMg = maxDailyMg / dosesPerDay;
      capped = true;
      capReason = isEn
        ? 'Daily maximum cap applied (' + fmtNum(maxDailyMg, 0, lang) + ' mg/day)'
        : 'Tope máximo diario aplicado (' + fmtNum(maxDailyMg, 0, lang) + ' mg/día)';
    }
    if (maxSingleMg !== null && Number.isFinite(maxSingleMg) && maxSingleMg > 0 && appliedSingleMg > maxSingleMg) {
      appliedSingleMg = maxSingleMg;
      appliedDailyMg = appliedSingleMg * dosesPerDay;
      capped = true;
      capReason = isEn
        ? 'Single-dose maximum cap applied (' + fmtNum(maxSingleMg, 0, lang) + ' mg/dose)'
        : 'Tope máximo por toma aplicado (' + fmtNum(maxSingleMg, 0, lang) + ' mg/toma)';
    }

    var mlPerDose = appliedSingleMg / concMgPerMl;
    var mlPerDay = appliedDailyMg / concMgPerMl;
    var rawMlPerDose = rawSingleMg / concMgPerMl;
    var validDays = Number.isFinite(days) && days > 0 ? days : 0;
    var totalCourseMl = validDays > 0 ? mlPerDay * validDays : null;
    var bottles60 = totalCourseMl ? Math.ceil(totalCourseMl / 60) : null;
    var bottles90 = totalCourseMl ? Math.ceil(totalCourseMl / 90) : null;
    var highVolumeTip = mlPerDose > 15;
    var isDrops = concMl <= 1 && concMg >= 50;

    return {
      valid: true,
      weightKg: weightKg,
      doseMode: doseMode,
      doseMgKg: doseMgKg,
      intervalHours: intervalHours,
      dosesPerDay: dosesPerDay,
      concMg: concMg,
      concMl: concMl,
      concMgPerMl: concMgPerMl,
      rawDailyMg: rawDailyMg,
      rawSingleMg: rawSingleMg,
      rawMlPerDose: rawMlPerDose,
      appliedDailyMg: appliedDailyMg,
      appliedSingleMg: appliedSingleMg,
      effectiveMgKgDay: appliedDailyMg / weightKg,
      effectiveMgKgDose: appliedSingleMg / weightKg,
      mlPerDose: mlPerDose,
      mlPerDay: mlPerDay,
      days: validDays,
      totalCourseMl: totalCourseMl,
      bottles60: bottles60,
      bottles90: bottles90,
      capped: capped,
      capReason: capReason,
      highVolumeTip: highVolumeTip,
      isDrops: isDrops
    };
  }

  function calcPediatricDoseRange(input) {
    var opts = input || {};
    var minMgKg = Number.isFinite(opts.minMgKg) && opts.minMgKg > 0 ? opts.minMgKg : Number(opts.doseMgKg);
    var recMgKg = Number.isFinite(opts.recMgKg) && opts.recMgKg > 0 ? opts.recMgKg : Number(opts.doseMgKg);
    var maxMgKg = Number.isFinite(opts.maxMgKg) && opts.maxMgKg > 0 ? opts.maxMgKg : recMgKg;

    var base = {
      weightKg: opts.weightKg,
      weightUnit: opts.weightUnit,
      doseMode: opts.doseMode,
      intervalHours: opts.intervalHours,
      concMg: opts.concMg,
      concMl: opts.concMl,
      maxDailyMg: opts.maxDailyMg,
      maxSingleMg: opts.maxSingleMg,
      days: opts.days,
      lang: opts.lang
    };

    var rec = calcPediatricDose(Object.assign({}, base, { doseMgKg: recMgKg }));
    if (!rec.valid) return rec;
    var min = calcPediatricDose(Object.assign({}, base, { doseMgKg: minMgKg }));
    var max = calcPediatricDose(Object.assign({}, base, { doseMgKg: maxMgKg }));

    return {
      valid: true,
      weightKg: rec.weightKg,
      isRange: Math.abs(maxMgKg - minMgKg) > 1e-6,
      min: min,
      rec: rec,
      max: max
    };
  }

  function bindStepper(btn, onStep) {
    var holdTimer = null;
    var repeatTimer = null;
    var didHold = false;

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
        onStep();
        repeatTimer = setInterval(onStep, 90);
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
      onStep();
    });
  }

  function initDom() {
    var form = document.getElementById('pdose-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';

    var drugSel = document.getElementById('pdose-drug');
    var presRow = document.getElementById('pdose-presentations');
    var drugNoteEl = document.getElementById('pdose-drug-note');

    var childModeBtns = document.querySelectorAll('[data-pdose-child-mode]');
    var weightWrap = document.getElementById('pdose-input-weight');
    var ageWrap = document.getElementById('pdose-input-age');
    var heightWrap = document.getElementById('pdose-input-height');
    var estChipEl = document.getElementById('pdose-est-chip');

    var weightIn = document.getElementById('pdose-weight');
    var weightUnit = document.getElementById('pdose-weight-unit');
    var ageYearsIn = document.getElementById('pdose-age-years');
    var ageMonthsIn = document.getElementById('pdose-age-months');
    var heightIn = document.getElementById('pdose-height');
    var heightUnit = document.getElementById('pdose-height-unit');

    var advancedDetails = document.getElementById('pdose-advanced');
    var modeBtns = document.querySelectorAll('[data-pdose-mode]');
    var doseIn = document.getElementById('pdose-mgkg');
    var doseUnitLbl = document.getElementById('pdose-dose-unit-lbl');
    var intervalSel = document.getElementById('pdose-interval');
    var concMgIn = document.getElementById('pdose-conc-mg');
    var concMlIn = document.getElementById('pdose-conc-ml');
    var maxDayIn = document.getElementById('pdose-max-day');
    var maxSingleIn = document.getElementById('pdose-max-single');
    var daysIn = document.getElementById('pdose-days');

    var mlDoseEl = document.getElementById('pdose-ml-dose');
    var freqTextEl = document.getElementById('pdose-freq-text');
    var everyBigEl = document.getElementById('pdose-every-big');
    var everySubEl = document.getElementById('pdose-every-sub');
    var daysBigEl = document.getElementById('pdose-days-big');
    var daysSubEl = document.getElementById('pdose-days-sub');

    var minMlEl = document.getElementById('pdose-min-ml');
    var minMetaEl = document.getElementById('pdose-min-meta');
    var minCapEl = document.getElementById('pdose-min-cap');
    var recMlEl = document.getElementById('pdose-rec-ml');
    var recMetaEl = document.getElementById('pdose-rec-meta');
    var recCapEl = document.getElementById('pdose-rec-cap');
    var maxMlEl = document.getElementById('pdose-max-ml');
    var maxMetaEl = document.getElementById('pdose-max-meta');
    var maxCapEl = document.getElementById('pdose-max-cap');

    var mgDayEl = document.getElementById('pdose-mg-day');
    var totalMlEl = document.getElementById('pdose-total-ml');
    var bottlesEl = document.getElementById('pdose-bottles');
    var badgeEl = document.getElementById('pdose-badge');
    var warnEl = document.getElementById('pdose-warn');
    var tipEl = document.getElementById('pdose-tip');
    var formulaEl = document.getElementById('pdose-formula-live');
    var errEl = document.getElementById('pdose-error');
    var copyBtn = document.getElementById('pdose-copy');

    var childMode = 'weight';
    var doseMode = 'per_day';
    var prevUnit = weightUnit ? weightUnit.value : 'kg';
    var prevHtUnit = heightUnit ? heightUnit.value : 'cm';
    var userOverrodeDose = false;
    var lastRange = null;
    var lastEstimateLabel = '';

    function syncChildModeUI() {
      childModeBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.pdoseChildMode === childMode));
      });
      if (weightWrap) weightWrap.hidden = childMode !== 'weight';
      if (ageWrap) ageWrap.hidden = childMode !== 'age';
      if (heightWrap) heightWrap.hidden = childMode !== 'height';
    }

    function syncModeButtons() {
      modeBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.pdoseMode === doseMode));
      });
      if (doseUnitLbl) {
        doseUnitLbl.textContent = doseMode === 'per_day'
          ? (isEn ? 'mg/kg/day' : 'mg/kg/día')
          : (isEn ? 'mg/kg/dose' : 'mg/kg/toma');
      }
    }

    function highlightActivePresentation() {
      if (!presRow) return;
      var curMg = parseNum(concMgIn.value);
      var curMl = parseNum(concMlIn.value);
      presRow.querySelectorAll('[data-conc-mg]').forEach(function (btn) {
        var match = curMg === Number(btn.dataset.concMg) && curMl === Number(btn.dataset.concMl);
        btn.setAttribute('aria-pressed', String(match));
      });
    }

    function renderPresentations(preset) {
      if (!presRow) return;
      if (!preset || !preset.presentations || !preset.presentations.length) {
        presRow.innerHTML = '';
        presRow.hidden = true;
        return;
      }
      presRow.hidden = false;
      presRow.innerHTML = preset.presentations.map(function (p) {
        return '<button type="button" class="preset-btn" data-conc-mg="' + p[0] + '" data-conc-ml="' + p[1] + '" aria-pressed="false">' + p[2] + '</button>';
      }).join('');
      presRow.querySelectorAll('[data-conc-mg]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          concMgIn.value = btn.dataset.concMg;
          concMlIn.value = btn.dataset.concMl;
          highlightActivePresentation();
          update();
        });
      });
      highlightActivePresentation();
    }

    function applyDrugPreset(key) {
      var p = DRUG_PRESETS[key];
      if (!p) return;
      doseMode = p.doseMode;
      userOverrodeDose = false;
      syncModeButtons();
      doseIn.value = String(p.recMgKg);
      intervalSel.value = String(p.intervalHours);
      concMgIn.value = String(p.concMg);
      concMlIn.value = String(p.concMl);
      maxDayIn.value = p.maxDailyMg ? String(p.maxDailyMg) : '';
      maxSingleIn.value = p.maxSingleMg ? String(p.maxSingleMg) : '';
      daysIn.value = String(p.days);
      if (drugNoteEl) drugNoteEl.textContent = isEn ? p.noteEn : p.noteEs;
      if (advancedDetails) {
        advancedDetails.open = key === 'custom';
      }
      renderPresentations(p);
      update();
    }

    function resolveChildWeight() {
      if (childMode === 'weight') {
        var raw = parseNum(weightIn ? weightIn.value : '');
        if (estChipEl) estChipEl.hidden = true;
        lastEstimateLabel = '';
        return {
          valid: raw !== null && raw > 0,
          weightKg: raw,
          weightUnit: weightUnit ? weightUnit.value : 'kg',
          estimated: false,
          error: isEn ? 'Enter a valid positive weight.' : 'Ingresá un peso positivo válido.'
        };
      }
      if (childMode === 'age') {
        var y = parseNum(ageYearsIn ? ageYearsIn.value : '') || 0;
        var m = parseNum(ageMonthsIn ? ageMonthsIn.value : '') || 0;
        var totalM = y * 12 + m;
        var estA = estimateWeightFromAge(totalM, lang);
        if (!estA.valid) {
          if (estChipEl) estChipEl.hidden = true;
          return estA;
        }
        var ageLbl = Math.floor(totalM / 12) + (isEn ? ' y ' : ' a ') + fmtNum(totalM % 12, 0, lang) + (isEn ? ' mo' : ' m');
        lastEstimateLabel = (isEn ? 'Estimated by age (WHO P50): ' : 'Peso estimado por edad (P50 OMS): ') + fmtNum(estA.weightKg, 1, lang) + ' kg';
        if (estChipEl) {
          estChipEl.hidden = false;
          estChipEl.textContent = (isEn
            ? 'Estimated weight for ' + ageLbl + ' (WHO P50): ' + fmtNum(estA.weightKg, 1, lang) + ' kg — confirm with actual weight when available.'
            : 'Peso estimado para ' + ageLbl + ' (P50 OMS): ' + fmtNum(estA.weightKg, 1, lang) + ' kg — confirmar con el peso real cuando esté disponible.');
        }
        return { valid: true, weightKg: estA.weightKg, weightUnit: 'kg', estimated: true };
      }

      var hRaw = parseNum(heightIn ? heightIn.value : '');
      var hCm = hRaw !== null && heightUnit && heightUnit.value === 'in' ? hRaw * CM_PER_IN : hRaw;
      var estH = estimateWeightFromHeight(hCm, lang);
      if (!estH.valid) {
        if (estChipEl) estChipEl.hidden = true;
        return estH;
      }
      lastEstimateLabel = (isEn ? 'Estimated by height (WHO P50): ' : 'Peso estimado por talla (P50 OMS): ') + fmtNum(estH.weightKg, 1, lang) + ' kg';
      if (estChipEl) {
        estChipEl.hidden = false;
        estChipEl.textContent = (isEn
          ? 'Estimated weight for ' + fmtNum(hCm, 0, lang) + ' cm (WHO P50): ' + fmtNum(estH.weightKg, 1, lang) + ' kg — confirm with actual weight when available.'
          : 'Peso estimado para ' + fmtNum(hCm, 0, lang) + ' cm (P50 OMS): ' + fmtNum(estH.weightKg, 1, lang) + ' kg — confirmar con el peso real cuando esté disponible.');
      }
      return { valid: true, weightKg: estH.weightKg, weightUnit: 'kg', estimated: true };
    }

    function clearOutputs() {
      [mlDoseEl, minMlEl, recMlEl, maxMlEl, mgDayEl, totalMlEl, bottlesEl, formulaEl].forEach(function (el) {
        if (el) el.textContent = '—';
      });
      [minMetaEl, recMetaEl, maxMetaEl].forEach(function (el) { if (el) el.textContent = '—'; });
      [minCapEl, recCapEl, maxCapEl].forEach(function (el) { if (el) el.hidden = true; });
    }

    function fmtVol(ml) {
      var dec = ml < 5 ? 2 : 1;
      return fmtNum(ml, dec, lang) + ' mL';
    }

    function update() {
      highlightActivePresentation();
      var wt = resolveChildWeight();
      if (!wt.valid) {
        lastRange = null;
        if (errEl) { errEl.hidden = false; errEl.textContent = wt.error; }
        clearOutputs();
        return;
      }

      var preset = drugSel && DRUG_PRESETS[drugSel.value] ? DRUG_PRESETS[drugSel.value] : DRUG_PRESETS.custom;
      var parsedDose = parseNum(doseIn.value);
      var usePresetRange = preset.id !== 'custom' && !userOverrodeDose;
      var range = calcPediatricDoseRange({
        weightKg: wt.weightKg,
        weightUnit: wt.weightUnit,
        doseMode: doseMode,
        doseMgKg: parsedDose,
        minMgKg: usePresetRange ? preset.minMgKg : parsedDose,
        recMgKg: usePresetRange ? preset.recMgKg : parsedDose,
        maxMgKg: usePresetRange ? preset.maxMgKg : parsedDose,
        intervalHours: Number(intervalSel.value),
        concMg: parseNum(concMgIn.value),
        concMl: parseNum(concMlIn.value),
        maxDailyMg: maxDayIn.value.trim() !== '' ? parseNum(maxDayIn.value) : null,
        maxSingleMg: maxSingleIn.value.trim() !== '' ? parseNum(maxSingleIn.value) : null,
        days: daysIn.value.trim() !== '' ? parseNum(daysIn.value) : 0,
        lang: lang
      });
      lastRange = range;
      if (!range.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = range.error; }
        clearOutputs();
        return;
      }
      if (errEl) errEl.hidden = true;

      var rec = range.rec;
      var min = range.min;
      var max = range.max;
      var mlDec = rec.mlPerDose < 5 ? 2 : 1;

      if (mlDoseEl) mlDoseEl.textContent = fmtNum(rec.mlPerDose, mlDec, lang);
      if (freqTextEl) {
        freqTextEl.textContent = (wt.estimated
          ? (isEn ? 'Estimated weight: ' : 'Peso estimado: ')
          : (isEn ? 'Weight: ' : 'Peso: '))
          + fmtNum(rec.weightKg, 1, lang) + ' kg · '
          + fmtNum(rec.appliedSingleMg, 0, lang) + (isEn ? ' mg/dose' : ' mg/toma');
      }

      if (everyBigEl) {
        everyBigEl.textContent = (isEn ? 'Every ' : 'Cada ') + rec.intervalHours + (isEn ? ' hours' : ' horas');
      }
      if (everySubEl) {
        everySubEl.textContent = fmtNum(rec.dosesPerDay, 0, lang) + (isEn ? ' doses per day' : (rec.dosesPerDay === 1 ? ' toma por día' : ' tomas por día'));
      }
      if (daysBigEl) {
        if (rec.days > 0) {
          daysBigEl.textContent = (isEn ? 'For ' : 'Por ') + fmtNum(rec.days, 0, lang) + (isEn ? (rec.days === 1 ? ' day' : ' days') : (rec.days === 1 ? ' día' : ' días'));
        } else {
          daysBigEl.textContent = isEn ? 'Per clinical guidance' : 'Según indicación';
        }
      }
      if (daysSubEl) {
        var dr = isEn ? preset.daysRangeEn : preset.daysRangeEs;
        daysSubEl.textContent = dr ? ((isEn ? 'Usual: ' : 'Habitual: ') + dr) : (isEn ? 'Adjust days manually if needed' : 'Ajustable en opciones avanzadas');
      }

      function fillCard(volEl, metaEl, capEl, item) {
        if (volEl) volEl.textContent = fmtVol(item.mlPerDose);
        if (metaEl) {
          var rateVal = item.doseMode === 'per_day' ? item.effectiveMgKgDay : item.effectiveMgKgDose;
          var rateUnit = item.doseMode === 'per_day' ? (isEn ? 'mg/kg/d' : 'mg/kg/d') : (isEn ? 'mg/kg' : 'mg/kg');
          metaEl.textContent = fmtNum(item.appliedSingleMg, 0, lang) + ' mg · ' + fmtNum(rateVal, 1, lang) + ' ' + rateUnit;
        }
        if (capEl) capEl.hidden = !item.capped;
      }
      fillCard(minMlEl, minMetaEl, minCapEl, min);
      fillCard(recMlEl, recMetaEl, recCapEl, rec);
      fillCard(maxMlEl, maxMetaEl, maxCapEl, max);

      if (mgDayEl) mgDayEl.textContent = fmtNum(rec.appliedDailyMg, 0, lang) + ' mg/d';
      if (totalMlEl) totalMlEl.textContent = rec.totalCourseMl ? fmtNum(rec.totalCourseMl, 1, lang) + ' mL' : '—';
      if (bottlesEl) {
        bottlesEl.textContent = rec.totalCourseMl
          ? rec.bottles60 + '×60 mL · ' + rec.bottles90 + '×90 mL'
          : '—';
      }

      if (badgeEl) {
        if (rec.capped || max.capped) {
          badgeEl.className = 'status-badge status-badge--warn';
          badgeEl.textContent = rec.capped
            ? (isEn ? 'Adult max cap applied' : 'Tope máximo aplicado')
            : (isEn ? 'Max range capped for safety' : 'Máximo limitado por tope');
        } else {
          badgeEl.className = 'status-badge status-badge--ok';
          badgeEl.textContent = wt.estimated
            ? (isEn ? 'Based on WHO P50 est. weight' : 'Calculado con peso est. OMS')
            : (isEn ? 'Recommended dose ready' : 'Dosis lista según peso');
        }
      }

      if (warnEl) {
        var capItem = rec.capped ? rec : (max.capped ? max : null);
        warnEl.hidden = !capItem;
        if (capItem) {
          warnEl.textContent = capItem.capReason + ' — '
            + (isEn
              ? 'Raw calculation was ' + fmtNum(capItem.rawMlPerDose, 1, lang) + ' mL/dose (' + fmtNum(capItem.rawDailyMg, 0, lang) + ' mg/day). Using safe adult cap.'
              : 'El cálculo puro por peso daba ' + fmtNum(capItem.rawMlPerDose, 1, lang) + ' mL/toma (' + fmtNum(capItem.rawDailyMg, 0, lang) + ' mg/día). Se aplica el tope de seguridad.');
        }
      }

      if (tipEl) {
        var tips = [];
        if (rec.highVolumeTip) {
          tips.push(isEn
            ? 'Volume exceeds 15 mL/dose: consider a more concentrated suspension (e.g., 500 mg/5 mL) if available.'
            : 'El volumen supera 15 mL/toma: considerar una suspensión más concentrada (ej. 500 mg/5 mL) para facilitar la toma.');
        }
        if (rec.isDrops) {
          tips.push(isEn
            ? 'Concentrated drops: measure in mL with an oral syringe or verify the exact dropper calibration on the package.'
            : 'Gotas concentradas: preferir jeringa oral en mL o verificar la calibración exacta del gotero del envase.');
        }
        tipEl.hidden = tips.length === 0;
        tipEl.textContent = tips.join(' ');
      }

      if (formulaEl) {
        formulaEl.textContent = fmtNum(rec.weightKg, 1, lang) + ' kg × ' + fmtNum(rec.doseMgKg, 1, lang)
          + ' mg/kg' + (rec.doseMode === 'per_day' ? '/' + (isEn ? 'day ÷ ' : 'día ÷ ') + rec.dosesPerDay : '/' + (isEn ? 'dose' : 'toma'))
          + ' = ' + fmtNum(rec.appliedSingleMg, 0, lang) + ' mg ÷ (' + fmtNum(rec.concMg, 0, lang) + '/' + fmtNum(rec.concMl, 0, lang)
          + ' mg/mL) = ' + fmtNum(rec.mlPerDose, mlDec, lang) + ' mL';
      }
    }

    function stepChildField(key, dir) {
      if (key === 'weight' && weightIn) {
        var u = weightUnit ? weightUnit.value : 'kg';
        var cur = parseNum(weightIn.value);
        if (cur === null || cur <= 0) cur = u === 'lb' ? 33 : 15;
        var step = u === 'lb' ? 1 : (((dir > 0 && cur < 10) || (dir < 0 && cur <= 10)) ? 0.2 : 0.5);
        var minW = u === 'lb' ? 1 : 0.5;
        var maxW = u === 'lb' ? 330 : 150;
        var next = Math.max(minW, Math.min(maxW, cur + dir * step));
        weightIn.value = fmtInput(next, step < 1 ? 1 : 0);
      } else if (key === 'age-years' && ageYearsIn) {
        var cy = Math.round(parseNum(ageYearsIn.value) || 0);
        var ny = Math.max(0, Math.min(19, cy + dir));
        ageYearsIn.value = String(ny);
        if (ny === 19 && ageMonthsIn) ageMonthsIn.value = '0';
      } else if (key === 'age-months' && ageMonthsIn) {
        var yv = Math.round(parseNum(ageYearsIn ? ageYearsIn.value : '0') || 0);
        var cm = Math.round(parseNum(ageMonthsIn.value) || 0) + dir;
        if (cm >= 12) {
          if (yv < 19) { yv += 1; cm = 0; } else { cm = 0; }
        } else if (cm < 0) {
          if (yv > 0) { yv -= 1; cm = 11; } else { cm = 0; }
        }
        if (ageYearsIn) ageYearsIn.value = String(yv);
        ageMonthsIn.value = String(cm);
      } else if (key === 'height' && heightIn) {
        var hu = heightUnit ? heightUnit.value : 'cm';
        var ch = parseNum(heightIn.value);
        if (ch === null || ch <= 0) ch = hu === 'in' ? 38 : 96;
        var hs = hu === 'in' ? 0.5 : 1;
        var hMin = hu === 'in' ? 18 : 45;
        var hMax = hu === 'in' ? 68 : 175;
        var nh = Math.max(hMin, Math.min(hMax, ch + dir * hs));
        heightIn.value = fmtInput(nh, hu === 'in' ? 1 : 0);
      }
      update();
    }

    childModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        childMode = btn.dataset.pdoseChildMode || 'weight';
        syncChildModeUI();
        update();
      });
    });

    document.querySelectorAll('[data-pdose-step]').forEach(function (btn) {
      var key = btn.dataset.pdoseStep;
      var dir = Number(btn.dataset.dir || 1);
      bindStepper(btn, function () { stepChildField(key, dir); });
    });

    document.querySelectorAll('[data-pdose-quick-wt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        childMode = 'weight';
        syncChildModeUI();
        if (weightUnit) { weightUnit.value = 'kg'; prevUnit = 'kg'; }
        if (weightIn) weightIn.value = btn.dataset.pdoseQuickWt;
        update();
      });
    });

    if (drugSel) {
      drugSel.addEventListener('change', function () {
        applyDrugPreset(drugSel.value);
      });
    }

    if (doseIn) {
      doseIn.addEventListener('input', function () {
        userOverrodeDose = true;
      });
    }

    modeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        doseMode = btn.dataset.pdoseMode === 'per_dose' ? 'per_dose' : 'per_day';
        userOverrodeDose = true;
        syncModeButtons();
        update();
      });
    });

    if (weightUnit) {
      weightUnit.addEventListener('change', function () {
        var v = parseNum(weightIn.value);
        if (v !== null && v > 0 && weightUnit.value !== prevUnit) {
          weightIn.value = fmtInput(weightUnit.value === 'lb' ? v / KG_PER_LB : v * KG_PER_LB, 1);
        }
        prevUnit = weightUnit.value;
        update();
      });
    }

    if (heightUnit) {
      heightUnit.addEventListener('change', function () {
        var v = parseNum(heightIn.value);
        if (v !== null && v > 0 && heightUnit.value !== prevHtUnit) {
          heightIn.value = fmtInput(heightUnit.value === 'in' ? v / CM_PER_IN : v * CM_PER_IN, heightUnit.value === 'in' ? 1 : 0);
        }
        prevHtUnit = heightUnit.value;
        update();
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRange || !lastRange.valid) return;
        var preset = drugSel && DRUG_PRESETS[drugSel.value] ? DRUG_PRESETS[drugSel.value] : null;
        var drugName = preset ? (isEn ? preset.en : preset.es) : '';
        var rec = lastRange.rec;
        var text = (drugName ? drugName + ' (' + rec.concMg + ' mg/' + rec.concMl + ' mL) — ' : '')
          + (isEn ? 'Rec: ' : 'Recomendado: ') + fmtVol(rec.mlPerDose)
          + ' (' + (isEn ? 'range ' : 'rango ') + fmtVol(lastRange.min.mlPerDose) + '–' + fmtVol(lastRange.max.mlPerDose) + ') '
          + (isEn ? 'every ' : 'cada ') + rec.intervalHours + (isEn ? ' h' : ' hs')
          + (rec.days > 0 ? (isEn ? ' for ' : ' por ') + rec.days + (isEn ? ' days' : ' días') : '')
          + (rec.capped ? ' [' + (isEn ? 'MAX CAP' : 'TOPE MÁX') + ']' : '')
          + ' — ' + (lastEstimateLabel || ((isEn ? 'Weight: ' : 'Peso: ') + fmtNum(rec.weightKg, 1, lang) + ' kg'))
          + (isEn ? ' (educational reference).' : ' (referencia educativa).');
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    syncChildModeUI();
    applyDrugPreset(drugSel ? drugSel.value : 'amox_alta');
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDom);
    } else {
      initDom();
    }
  }

  return {
    DRUG_PRESETS: DRUG_PRESETS,
    estimateWeightFromAge: estimateWeightFromAge,
    estimateWeightFromHeight: estimateWeightFromHeight,
    calcPediatricDose: calcPediatricDose,
    calcPediatricDoseRange: calcPediatricDoseRange
  };
});
