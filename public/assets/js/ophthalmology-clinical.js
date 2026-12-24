/**
 * CalcFisio — Módulo Clínico de Oftalmología (Glaucoma, Córnea y Retina)
 * Incluye:
 *  5. Ajuste de PIO por Paquimetría (CCT): Dresdner/Kohlhaas, Ehlers y Doughty
 *  6. Estadificación de Glaucoma (Hodapp-Parrish-Anderson)
 *  7. Dosis de Hidroxicloroquina (Peso Real AAO 2016 vs Ideal Devine AAO 2011)
 *  8. Esquema de Descenso (Taper) de Corticoides Tópicos (fechas UTC + imprimible)
 *  9. Cuestionario de Ojo Seco (OSDI — 12 preguntas, 3 subescalas)
 * 10. Simulador Visual de Relación Copa/Disco (SVG + regla ISNT)
 *
 * 100 % JavaScript puro compatible con navegador y Node.js (node:vm).
 */
(function (root, factory) {
  var utils = (typeof module !== 'undefined' && module.exports)
    ? require('./calc-utils.js')
    : root.CalcFisioUtils;
  var api = factory(utils);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalcFisioOphthClinical = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (utils) {
  'use strict';

  function isEn(lang) {
    if (lang === 'en') return true;
    if (lang === 'es') return false;
    return utils && typeof utils.getLang === 'function' ? utils.getLang() === 'en' : false;
  }

  function fmt(val, dec, lang) {
    var active = isEn(lang) ? 'en' : 'es';
    if (utils && typeof utils.formatNumber === 'function') {
      return utils.formatNumber(val, dec, active);
    }
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    var s = val.toFixed(dec);
    return active === 'en' ? s : s.replace('.', ',');
  }

  function fmtSigned(val, dec, unit, lang) {
    var active = isEn(lang) ? 'en' : 'es';
    if (utils && typeof utils.formatSigned === 'function') {
      return utils.formatSigned(val, dec, unit, active);
    }
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    var r = Number(val.toFixed(dec));
    if (Object.is(r, -0)) r = 0;
    var sign = r > 0 ? '+' : (r < 0 ? '−' : '');
    return sign + fmt(Math.abs(r), dec, active) + (unit ? ' ' + unit : '');
  }

  function parseNum(raw) {
    return utils && typeof utils.parseLocaleNumber === 'function'
      ? utils.parseLocaleNumber(raw)
      : (raw === '' || raw === null || raw === undefined ? null : Number(raw));
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // =========================================================================
  // 5. Ajuste de PIO por Paquimetría (CCT)
  // =========================================================================

  function computeAdjustedIOP(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var iop = opts.iop;
    var cct = opts.cct;
    var formula = opts.formula === 'ehlers' || opts.formula === 'doughty' ? opts.formula : 'dresdner';

    if (!Number.isFinite(iop) || iop <= 0 || iop > 80) {
      return { valid: false, error: en ? 'Enter a measured IOP between 1 and 80 mmHg.' : 'Ingresá una PIO medida entre 1 y 80 mmHg.' };
    }
    if (!Number.isFinite(cct) || cct < 300 || cct > 800) {
      return { valid: false, error: en ? 'Enter a CCT between 300 and 800 µm.' : 'Ingresá una paquimetría (CCT) entre 300 y 800 µm.' };
    }

    var dresdnerDelta = -0.0423 * cct + 23.28;
    var ehlersDelta = 0.071 * (545 - cct);
    var doughtyDelta = 0.05 * (545 - cct);

    var results = {
      dresdner: { id: 'dresdner', name: en ? 'Dresdner / Kohlhaas (2006)' : 'Dresdner / Kohlhaas (2006)', delta: dresdnerDelta, adjusted: iop + dresdnerDelta, ref: '550 µm' },
      ehlers: { id: 'ehlers', name: 'Ehlers (1975)', delta: ehlersDelta, adjusted: iop + ehlersDelta, ref: '545 µm' },
      doughty: { id: 'doughty', name: 'Doughty & Zaman (2000)', delta: doughtyDelta, adjusted: iop + doughtyDelta, ref: '545 µm' }
    };

    var selected = results[formula];
    var cctClass = cct < 520
      ? { type: 'thin', label: en ? 'Thin cornea (< 520 µm) — GAT may underestimate' : 'Córnea fina (< 520 µm) — puede subestimar PIO' }
      : (cct > 580
        ? { type: 'thick', label: en ? 'Thick cornea (> 580 µm) — GAT may overestimate' : 'Córnea gruesa (> 580 µm) — puede sobreestimar PIO' }
        : { type: 'average', label: en ? 'Average thickness (520–580 µm)' : 'Espesor promedio (520–580 µm)' });

    var iopAdj = selected.adjusted;
    var iopStatus = iopAdj < 10
      ? { status: 'low', label: en ? 'Low (< 10 mmHg)' : 'Baja (< 10 mmHg)' }
      : (iopAdj <= 21
        ? { status: 'normal', label: en ? 'Statistical normal (10–21)' : 'Rango estadístico normal (10–21)' }
        : (iopAdj < 30
          ? { status: 'high', label: en ? 'Elevated (> 21 mmHg)' : 'Elevada (> 21 mmHg)' }
          : { status: 'critical', label: en ? 'Markedly elevated (≥ 30)' : 'Marcadamente elevada (≥ 30)' }));

    return {
      valid: true,
      iop: iop,
      cct: cct,
      selected: selected,
      formulas: results,
      cctClass: cctClass,
      iopStatus: iopStatus,
      note: en
        ? 'Educational note (AAO/EGS): CCT correction formulas are approximate guides only. Always record the uncorrected Goldmann IOP alongside CCT and interpret in context with optic nerve, OCT, and visual fields.'
        : 'Nota educativa (AAO/EGS): las fórmulas de corrección por paquimetría son orientativas. Registrá siempre la PIO real medida por Goldmann junto al CCT e interpretá según nervio óptico, OCT y campo visual.'
    };
  }

  // =========================================================================
  // 6. Estadificación de Glaucoma (Hodapp-Parrish-Anderson)
  // =========================================================================

  var STAGE_ORDER = { early: 0, moderate: 1, severe: 2 };

  function maxStage(a, b) {
    return STAGE_ORDER[b] > STAGE_ORDER[a] ? b : a;
  }

  function stageLabel(stage, lang) {
    var en = isEn(lang);
    if (stage === 'severe') return en ? 'Severe' : 'Avanzado / Severo';
    if (stage === 'moderate') return en ? 'Moderate' : 'Moderado';
    return en ? 'Early' : 'Leve / Temprano';
  }

  function stageGlaucomaHPA(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var program = opts.program === '30-2' ? '30-2' : '24-2';
    var md = opts.md;
    var psd = Number.isFinite(opts.psd) ? opts.psd : null;
    var pointsP5 = Number.isFinite(opts.pointsP5) ? Math.max(0, Math.round(opts.pointsP5)) : 0;
    var pointsP1 = Number.isFinite(opts.pointsP1) ? Math.max(0, Math.round(opts.pointsP1)) : 0;
    var central5 = opts.central5 || 'none';

    if (!Number.isFinite(md) || md > 10 || md < -40) {
      return { valid: false, error: en ? 'Enter a valid Mean Deviation (MD) between −40 and +10 dB.' : 'Ingresá una desviación media (MD) válida entre −40 y +10 dB.' };
    }

    var totalPoints = program === '30-2' ? 76 : 52;
    var p5Mod = program === '30-2' ? 18 : 13;
    var p5Sev = program === '30-2' ? 37 : 26;

    var mdStage = md < -12 ? 'severe' : (md <= -6 ? 'moderate' : 'early');
    var p5Stage = pointsP5 >= p5Sev ? 'severe' : (pointsP5 >= p5Mod ? 'moderate' : 'early');
    var p1Stage = pointsP1 >= 20 ? 'severe' : (pointsP1 >= 10 ? 'moderate' : 'early');
    var c5Stage = (central5 === 'any_le0' || central5 === 'both_hemi_lt15')
      ? 'severe'
      : (central5 === 'one_hemi_lt15' ? 'moderate' : 'early');

    var finalStage = maxStage(maxStage(mdStage, p5Stage), maxStage(p1Stage, c5Stage));
    var statusMap = { early: 'normal', moderate: 'high', severe: 'critical' };

    var c5DescMap = {
      none: en ? 'No point < 15 dB' : 'Ningún punto < 15 dB',
      one_hemi_lt15: en ? 'Points < 15 dB in 1 hemifield' : 'Puntos < 15 dB en 1 hemicampo',
      both_hemi_lt15: en ? 'Points < 15 dB in both hemifields' : 'Puntos < 15 dB en ambos hemicampos',
      any_le0: en ? 'Any central 5° point ≤ 0 dB' : 'Algún punto ≤ 0 dB en 5° centrales'
    };

    var criteria = [
      { key: 'md', name: en ? 'Mean Deviation (MD)' : 'Desviación media (MD)', value: fmtSigned(md, 2, 'dB', activeLang), rule: '> −6 / −6 to −12 / < −12 dB', stage: mdStage, stageLabel: stageLabel(mdStage, activeLang) },
      { key: 'p5', name: en ? 'Points < 5% (Pattern Dev.)' : 'Puntos < 5% (Desv. patrón)', value: pointsP5 + ' / ' + totalPoints, rule: '< ' + p5Mod + ' / ' + p5Mod + '–' + (p5Sev - 1) + ' / ≥ ' + p5Sev, stage: p5Stage, stageLabel: stageLabel(p5Stage, activeLang) },
      { key: 'p1', name: en ? 'Points < 1% (Pattern Dev.)' : 'Puntos < 1% (Desv. patrón)', value: String(pointsP1), rule: '< 10 / 10–19 / ≥ 20', stage: p1Stage, stageLabel: stageLabel(p1Stage, activeLang) },
      { key: 'c5', name: en ? 'Central 5° sensitivity' : 'Sensibilidad 5° centrales', value: c5DescMap[central5] || c5DescMap.none, rule: en ? 'None / 1 hemi <15 / 2 hemi or ≤0 dB' : 'Normal / 1 hemi <15 / 2 hemi o ≤0 dB', stage: c5Stage, stageLabel: stageLabel(c5Stage, activeLang) }
    ];

    var drivers = criteria.filter(function (c) { return c.stage === finalStage; }).map(function (c) { return c.name; });

    var psdNote = null;
    if (psd !== null) {
      if (md < -12 && psd < 4) {
        psdNote = en
          ? 'Low PSD despite very negative MD (< −12 dB): suggests either diffuse media opacity (e.g., cataract) or advanced end-stage ("burned-out") visual field loss where global depression flattens pattern variance.'
          : 'PSD bajo pese a MD muy negativo (< −12 dB): sugiere opacidad de medios difusa (ej. catarata) o daño glaucomatoso terminal donde la pérdida global reduce la variabilidad focal.';
      } else if (psd >= 2.5) {
        psdNote = en
          ? 'Elevated PSD indicates localized / focal scotoma rather than uniform depression.'
          : 'PSD elevado: sugiere defecto focal o escotoma localizado más que una depresión difusa.';
      } else {
        psdNote = en
          ? 'PSD is relatively low; interpret alongside reliability indices (fixation losses, FP, FN) and GHT.'
          : 'PSD relativamente bajo; interpretar junto con índices de confiabilidad (pérdidas de fijación, FP, FN) y GHT.';
      }
    }

    return {
      valid: true,
      program: program,
      stage: finalStage,
      stageLabel: stageLabel(finalStage, activeLang),
      status: statusMap[finalStage],
      criteria: criteria,
      drivers: drivers,
      psdNote: psdNote
    };
  }

  // =========================================================================
  // 7. Dosis de Hidroxicloroquina (AAO 2016 vs 2011)
  // =========================================================================

  function computeHydroxychloroquine(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var sex = opts.sex === 'male' ? 'male' : 'female';
    var weightKg = opts.weightKg;
    var heightCm = opts.heightCm;
    var dailyDoseMg = opts.dailyDoseMg;
    var years = Number.isFinite(opts.years) && opts.years >= 0 ? opts.years : 0;
    var rf = opts.riskFactors || {};

    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 250) {
      return { valid: false, error: en ? 'Enter a weight between 20 and 250 kg.' : 'Ingresá un peso entre 20 y 250 kg.' };
    }
    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 230) {
      return { valid: false, error: en ? 'Enter a height between 100 and 230 cm.' : 'Ingresá una estatura entre 100 y 230 cm.' };
    }
    if (!Number.isFinite(dailyDoseMg) || dailyDoseMg < 0 || dailyDoseMg > 1200) {
      return { valid: false, error: en ? 'Enter a daily dose between 0 and 1200 mg.' : 'Ingresá una dosis diaria entre 0 y 1200 mg.' };
    }

    var heightIn = heightCm / 2.54;
    var rawIbw = (sex === 'male' ? 50 : 45.5) + 2.3 * (heightIn - 60);
    var ibwKg = Math.max(30, rawIbw);
    var shortStatureWarning = heightCm < 152.4;

    var abwDosePerKg = dailyDoseMg / weightKg;
    var abwMaxRaw = 5.0 * weightKg;
    var abwMaxCapped = Math.min(400, abwMaxRaw);
    var abwExceeds = abwDosePerKg > 5.001;

    var ibwDosePerKg = dailyDoseMg / ibwKg;
    var ibwMaxRaw = 6.5 * ibwKg;
    var ibwExceeds = ibwDosePerKg > 6.501;

    // Weekly 200 mg tablet schedule to stay ≤ 5.0 mg/kg/day (capped 400 mg/day)
    var weeklyTargetMg = abwMaxCapped * 7;
    var maxTabsPerWeek = Math.max(1, Math.min(14, Math.floor(weeklyTargetMg / 200)));
    var avgDailyFromTabs = (maxTabsPerWeek * 200) / 7;
    var avgMgPerKg = avgDailyFromTabs / weightKg;

    var schedulePattern;
    if (maxTabsPerWeek <= 7) {
      var offDays = 7 - maxTabsPerWeek;
      schedulePattern = en
        ? maxTabsPerWeek + ' days × 200 mg (1 tab)' + (offDays > 0 ? ' + ' + offDays + ' days off' : '')
        : maxTabsPerWeek + ' días × 200 mg (1 comp.)' + (offDays > 0 ? ' + ' + offDays + ' días sin toma' : '');
    } else {
      var days400 = maxTabsPerWeek - 7;
      var days200 = 14 - maxTabsPerWeek;
      schedulePattern = en
        ? days400 + ' days × 400 mg (2 tabs)' + (days200 > 0 ? ' + ' + days200 + ' days × 200 mg (1 tab)' : '')
        : days400 + ' días × 400 mg (2 comp.)' + (days200 > 0 ? ' + ' + days200 + ' días × 200 mg (1 comp.)' : '');
    }

    var cumulativeGrams = (dailyDoseMg * 365.25 * years) / 1000;

    var majorFactors = [];
    if (abwExceeds) majorFactors.push(en ? 'Dose > 5.0 mg/kg/day (ABW)' : 'Dosis > 5,0 mg/kg/día (peso real)');
    if (years > 5) majorFactors.push(en ? 'Duration > 5 years' : 'Duración > 5 años');
    if (rf.renalDisease) majorFactors.push(en ? 'Renal disease' : 'Enfermedad renal');
    if (rf.tamoxifen) majorFactors.push(en ? 'Concomitant tamoxifen' : 'Uso de tamoxifeno');
    if (rf.maculopathy) majorFactors.push(en ? 'Pre-existing macular disease' : 'Maculopatía previa');

    var riskTier;
    if (abwDosePerKg > 5.5 || majorFactors.length >= 2 || (abwExceeds && (rf.tamoxifen || rf.maculopathy))) {
      riskTier = { level: 'high', status: 'critical', label: en ? 'High toxicity risk' : 'Riesgo elevado de toxicidad' };
    } else if (majorFactors.length === 1) {
      riskTier = { level: 'elevated', status: 'high', label: en ? 'Moderate / Increased risk' : 'Riesgo moderado / aumentado' };
    } else {
      riskTier = { level: 'low', status: 'normal', label: en ? 'Lower baseline risk' : 'Riesgo basal bajo' };
    }

    var screeningText = (years >= 5 || rf.renalDisease || rf.tamoxifen || rf.maculopathy || abwExceeds)
      ? (en
        ? 'AAO 2016: Annual screening recommended (10-2 visual field + SD-OCT; add mfERG or FAF when indicated).'
        : 'AAO 2016: Se recomienda control anual (campo visual 10-2 + OCT-SD; sumar mfERG o FAF según criterio).')
      : (en
        ? 'AAO 2016: Baseline exam within 1st year; begin annual screening after 5 years if no major risk factors arise.'
        : 'AAO 2016: Examen basal dentro del 1.er año; iniciar tamizaje anual a los 5 años si no hay factores de riesgo mayores.');

    return {
      valid: true,
      ibwKg: ibwKg,
      shortStatureWarning: shortStatureWarning,
      abwDosePerKg: abwDosePerKg,
      abwMaxRaw: abwMaxRaw,
      abwMaxCapped: abwMaxCapped,
      abwExceeds: abwExceeds,
      ibwDosePerKg: ibwDosePerKg,
      ibwMaxRaw: ibwMaxRaw,
      ibwExceeds: ibwExceeds,
      maxTabsPerWeek: maxTabsPerWeek,
      avgDailyFromTabs: avgDailyFromTabs,
      avgMgPerKg: avgMgPerKg,
      schedulePattern: schedulePattern,
      cumulativeGrams: cumulativeGrams,
      majorFactors: majorFactors,
      riskTier: riskTier,
      screeningText: screeningText,
      weeklySummary: maxTabsPerWeek + (en ? ' × 200 mg tabs/week (' : ' comp. de 200 mg/semana (') + fmt(avgDailyFromTabs, 1, activeLang) + ' mg/d)'
    };
  }

  // =========================================================================
  // 8. Esquema de Descenso (Taper) de Corticoides Tópicos (UTC-safe)
  // =========================================================================

  var TAPER_STEPS = [
    { id: 'q1h', dropsPerDay: 16, es: 'Cada 1 h (despierto)', en: 'Every 1 h (while awake)' },
    { id: 'q2h', dropsPerDay: 8, es: 'Cada 2 h (despierto)', en: 'Every 2 h (while awake)' },
    { id: 'q4h', dropsPerDay: 6, es: '6×/día (c/4 hs)', en: '6× daily (q4h)' },
    { id: 'qid', dropsPerDay: 4, es: '4×/día (c/6 hs)', en: '4× daily (q6h · QID)' },
    { id: 'tid', dropsPerDay: 3, es: '3×/día (c/8 hs)', en: '3× daily (q8h · TID)' },
    { id: 'bid', dropsPerDay: 2, es: '2×/día (c/12 hs)', en: '2× daily (q12h · BID)' },
    { id: 'qd', dropsPerDay: 1, es: '1×/día (c/24 hs)', en: 'Once daily (QD)' }
  ];

  function parseIsoDateUtc(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) {
      var now = new Date();
      return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    }
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function formatIsoUtc(ms) {
    var d = new Date(ms);
    var y = d.getUTCFullYear();
    var mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    var da = String(d.getUTCDate()).padStart(2, '0');
    return y + '-' + mo + '-' + da;
  }

  function formatDisplayDateUtc(ms, lang) {
    var d = new Date(ms);
    var da = String(d.getUTCDate()).padStart(2, '0');
    var mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    var y = d.getUTCFullYear();
    return isEn(lang) ? (y + '-' + mo + '-' + da) : (da + '/' + mo + '/' + y);
  }

  function buildSteroidTaperSchedule(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var drug = String(opts.drug || (en ? 'Prednisolone acetate 1%' : 'Acetato de prednisolona 1%')).trim();
    var eye = opts.eye || 'OD';
    var startFreqId = opts.startFreqId || 'qid';
    var stepDays = Number.isFinite(opts.stepDays) ? Math.round(opts.stepDays) : 7;
    var includeAlternateDay = Boolean(opts.includeAlternateDay);

    if (stepDays < 1 || stepDays > 60) {
      return { valid: false, error: en ? 'Step duration must be between 1 and 60 days.' : 'La duración por escalón debe estar entre 1 y 60 días.' };
    }

    var startIdx = TAPER_STEPS.findIndex(function (s) { return s.id === startFreqId; });
    if (startIdx === -1) startIdx = 3; // qid default

    var sequence = TAPER_STEPS.slice(startIdx);
    if (includeAlternateDay) {
      sequence.push({
        id: 'qod',
        dropsPerDay: 0.5,
        es: 'Día por medio (c/48 hs)',
        en: '1 drop every other day (QOD)'
      });
    }

    var DAY_MS = 86400000;
    var cursor = parseIsoDateUtc(opts.startDateIso);
    var startDateIso = formatIsoUtc(cursor);
    var rows = [];
    var dropsPerEye = 0;

    for (var i = 0; i < sequence.length; i++) {
      var step = sequence[i];
      var sMs = cursor;
      var eMs = cursor + (stepDays - 1) * DAY_MS;
      var stepDrops = step.dropsPerDay * stepDays;
      dropsPerEye += stepDrops;

      rows.push({
        index: i + 1,
        id: step.id,
        label: en ? step.en : step.es,
        dropsPerDay: step.dropsPerDay,
        days: stepDays,
        startIso: formatIsoUtc(sMs),
        endIso: formatIsoUtc(eMs),
        startDisplay: formatDisplayDateUtc(sMs, activeLang),
        endDisplay: formatDisplayDateUtc(eMs, activeLang),
        dropsPerEye: Math.round(stepDrops)
      });

      cursor = eMs + DAY_MS;
    }

    var eyeMultiplier = (eye === 'AO' || eye === 'OU') ? 2 : 1;
    var totalDays = sequence.length * stepDays;
    var totalDrops = Math.round(dropsPerEye * eyeMultiplier);
    var estimatedBottles5ml = Math.max(1, Math.ceil(totalDrops / 95));
    var endDateIso = rows[rows.length - 1].endIso;

    return {
      valid: true,
      drug: drug,
      eye: eye,
      startDateIso: startDateIso,
      endDateIso: endDateIso,
      startDisplay: rows[0].startDisplay,
      endDisplay: rows[rows.length - 1].endDisplay,
      totalDays: totalDays,
      totalWeeks: totalDays / 7,
      dropsPerEye: Math.round(dropsPerEye),
      totalDrops: totalDrops,
      estimatedBottles5ml: estimatedBottles5ml,
      rows: rows
    };
  }

  // =========================================================================
  // 9. Cuestionario de Ojo Seco (OSDI — 12 ítems)
  // =========================================================================

  var OSDI_QUESTIONS = [
    { group: 'A', allowNa: false, es: 'Sensibilidad a la luz', en: 'Eyes that are sensitive to light' },
    { group: 'A', allowNa: false, es: 'Sensación de arenilla en los ojos', en: 'Eyes that feel gritty' },
    { group: 'A', allowNa: false, es: 'Dolor o molestia ocular', en: 'Painful or sore eyes' },
    { group: 'A', allowNa: false, es: 'Visión borrosa', en: 'Blurred vision' },
    { group: 'A', allowNa: false, es: 'Mala visión', en: 'Poor vision' },
    { group: 'B', allowNa: true, es: 'Leer', en: 'Reading' },
    { group: 'B', allowNa: true, es: 'Conducir de noche', en: 'Driving at night' },
    { group: 'B', allowNa: true, es: 'Usar computadora o cajero automático', en: 'Working with a computer or bank machine (ATM)' },
    { group: 'B', allowNa: true, es: 'Mirar televisión', en: 'Watching TV' },
    { group: 'C', allowNa: true, es: 'Ambientes con viento', en: 'Windy conditions' },
    { group: 'C', allowNa: true, es: 'Lugares muy secos (baja humedad)', en: 'Places or areas with low humidity (very dry)' },
    { group: 'C', allowNa: true, es: 'Áreas con aire acondicionado', en: 'Areas that are air conditioned' }
  ];

  function classifyOsdi(score, lang) {
    var en = isEn(lang);
    if (score === null) return { status: 'neutral', severity: 'none', label: en ? 'Incomplete' : 'Incompleto' };
    if (score <= 12) return { status: 'normal', severity: 'normal', label: 'Normal (0–12)' };
    if (score <= 22) return { status: 'low', severity: 'mild', label: en ? 'Mild dry eye (13–22)' : 'Ojo seco leve (13–22)' };
    if (score <= 32) return { status: 'high', severity: 'moderate', label: en ? 'Moderate dry eye (23–32)' : 'Ojo seco moderado (23–32)' };
    return { status: 'critical', severity: 'severe', label: en ? 'Severe dry eye (33–100)' : 'Ojo seco severo (33–100)' };
  }

  function computeOsdiScore(answers, lang) {
    var list = Array.isArray(answers) ? answers : [];
    var sum = 0;
    var answeredCount = 0;
    var naCount = 0;
    var groups = {
      A: { sum: 0, count: 0 },
      B: { sum: 0, count: 0 },
      C: { sum: 0, count: 0 }
    };

    for (var i = 0; i < OSDI_QUESTIONS.length; i++) {
      var val = list[i];
      if (val === 'na' || val === 'N/A') {
        naCount += 1;
        continue;
      }
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 4) {
        sum += val;
        answeredCount += 1;
        var g = OSDI_QUESTIONS[i].group;
        groups[g].sum += val;
        groups[g].count += 1;
      }
    }

    var score = answeredCount > 0 ? (sum * 25) / answeredCount : null;
    var subScore = function (g) { return g.count > 0 ? (g.sum * 25) / g.count : null; };

    return {
      valid: answeredCount > 0,
      sum: sum,
      answeredCount: answeredCount,
      naCount: naCount,
      missingCount: OSDI_QUESTIONS.length - answeredCount - naCount,
      score: score,
      subscales: {
        A: subScore(groups.A),
        B: subScore(groups.B),
        C: subScore(groups.C)
      },
      classification: classifyOsdi(score, lang)
    };
  }

  // =========================================================================
  // DOM Mounts
  // =========================================================================

  function mountCctIop() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var iopEl = document.getElementById('iop-val');
    var cctEl = document.getElementById('iop-cct');
    var formBtns = Array.prototype.slice.call(document.querySelectorAll('[data-iop-formula]'));
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-iop-preset]'));
    var outVal = document.getElementById('iop-out-val');
    var outDelta = document.getElementById('iop-out-delta');
    var outBadge = document.getElementById('iop-badge');
    var outCctClass = document.getElementById('iop-cct-class');
    var outTable = document.getElementById('iop-table-body');
    var outNote = document.getElementById('iop-note');
    var errEl = document.getElementById('iop-error');
    var copyBtn = document.getElementById('copy-result');

    if (!iopEl || !outVal) return;

    var formula = 'dresdner';
    var copyText = '';

    formBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        formula = b.dataset.iopFormula;
        formBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.iopPreset.split(',');
        iopEl.value = p[0];
        cctEl.value = p[1];
        render();
      });
    });

    function render() {
      var res = computeAdjustedIOP({
        iop: parseNum(iopEl.value),
        cct: parseNum(cctEl.value),
        formula: formula,
        lang: activeLang
      });

      if (!res.valid) {
        if (errEl) { errEl.textContent = res.error; errEl.hidden = false; }
        outVal.textContent = '—';
        copyText = '';
        return;
      }

      if (errEl) errEl.hidden = true;
      outVal.textContent = fmt(res.selected.adjusted, 1, activeLang);
      if (outDelta) outDelta.textContent = fmtSigned(res.selected.delta, 1, 'mmHg', activeLang);
      if (outBadge) {
        outBadge.textContent = res.iopStatus.label;
        outBadge.dataset.status = res.iopStatus.status;
      }
      if (outCctClass) outCctClass.textContent = res.cctClass.label;
      if (outNote) outNote.textContent = res.note;
      if (outTable) {
        var list = [res.formulas.dresdner, res.formulas.ehlers, res.formulas.doughty];
        outTable.innerHTML = list.map(function (fItem) {
          var cls = fItem.id === res.selected.id ? ' class="is-highlighted"' : '';
          return '<tr' + cls + '><td><strong>' + fItem.name + '</strong></td>' +
            '<td class="mono">' + fItem.ref + '</td>' +
            '<td class="mono">' + fmtSigned(fItem.delta, 1, 'mmHg', activeLang) + '</td>' +
            '<td class="mono"><strong>' + fmt(fItem.adjusted, 1, activeLang) + ' mmHg</strong></td></tr>';
        }).join('');
      }

      copyText = (en ? 'CalcFisio — CCT-Adjusted IOP\n' : 'CalcFisio — PIO Corregida por Paquimetría\n') +
        (en ? 'Measured GAT IOP: ' : 'PIO medida (Goldmann): ') + fmt(res.iop, 1, activeLang) + ' mmHg · CCT: ' + Math.round(res.cct) + ' µm\n' +
        'Dresdner: ' + fmt(res.formulas.dresdner.adjusted, 1, activeLang) + ' mmHg (' + fmtSigned(res.formulas.dresdner.delta, 1, '', activeLang) + ')\n' +
        'Ehlers: ' + fmt(res.formulas.ehlers.adjusted, 1, activeLang) + ' mmHg (' + fmtSigned(res.formulas.ehlers.delta, 1, '', activeLang) + ')\n' +
        'Doughty: ' + fmt(res.formulas.doughty.adjusted, 1, activeLang) + ' mmHg (' + fmtSigned(res.formulas.doughty.delta, 1, '', activeLang) + ')';
    }

    [iopEl, cctEl].forEach(function (el) { el.addEventListener('input', render); });
    if (copyBtn) copyBtn.addEventListener('click', function () { utils.copyToClipboard(copyText, copyBtn); });
    render();
  }

  function mountGlaucomaHPA() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var progBtns = Array.prototype.slice.call(document.querySelectorAll('[data-hpa-prog]'));
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-hpa-preset]'));
    var mdEl = document.getElementById('hpa-md');
    var psdEl = document.getElementById('hpa-psd');
    var p5El = document.getElementById('hpa-p5');
    var p1El = document.getElementById('hpa-p1');
    var c5Radios = Array.prototype.slice.call(document.querySelectorAll('input[name="hpa-c5"]'));
    var outStage = document.getElementById('hpa-out-stage');
    var outBadge = document.getElementById('hpa-badge');
    var outDrivers = document.getElementById('hpa-drivers');
    var outTable = document.getElementById('hpa-table-body');
    var outPsdNote = document.getElementById('hpa-psd-note');
    var errEl = document.getElementById('hpa-error');
    var copyBtn = document.getElementById('copy-result');

    if (!mdEl || !outStage) return;

    var program = '24-2';
    var copyText = '';

    progBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        program = b.dataset.hpaProg;
        progBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });

    var presets = {
      early: { prog: '24-2', md: -3.2, psd: 3.1, p5: 6, p1: 2, c5: 'none' },
      moderate: { prog: '24-2', md: -8.4, psd: 6.5, p5: 17, p1: 11, c5: 'one_hemi_lt15' },
      severe: { prog: '24-2', md: -15.6, psd: 9.2, p5: 32, p1: 24, c5: 'both_hemi_lt15' },
      central_trap: { prog: '24-2', md: -4.0, psd: 5.4, p5: 7, p1: 3, c5: 'any_le0' }
    };

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var p = presets[b.dataset.hpaPreset];
        if (!p) return;
        program = p.prog;
        progBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.hpaProg === program)); });
        mdEl.value = String(p.md);
        psdEl.value = String(p.psd);
        p5El.value = String(p.p5);
        p1El.value = String(p.p1);
        c5Radios.forEach(function (r) { r.checked = r.value === p.c5; });
        render();
      });
    });

    function render() {
      var selectedC5 = (c5Radios.find(function (r) { return r.checked; }) || { value: 'none' }).value;
      var res = stageGlaucomaHPA({
        program: program,
        md: parseNum(mdEl.value),
        psd: psdEl ? parseNum(psdEl.value) : null,
        pointsP5: p5El ? parseNum(p5El.value) : 0,
        pointsP1: p1El ? parseNum(p1El.value) : 0,
        central5: selectedC5,
        lang: activeLang
      });

      if (!res.valid) {
        if (errEl) { errEl.textContent = res.error; errEl.hidden = false; }
        outStage.textContent = '—';
        copyText = '';
        return;
      }

      if (errEl) errEl.hidden = true;
      outStage.textContent = res.stageLabel;
      if (outBadge) {
        outBadge.textContent = res.stageLabel;
        outBadge.dataset.status = res.status;
      }
      if (outDrivers) {
        outDrivers.textContent = (en ? 'Determined by: ' : 'Determinado por: ') + res.drivers.join(' · ');
      }
      if (outTable) {
        outTable.innerHTML = res.criteria.map(function (c) {
          return '<tr><td><strong>' + c.name + '</strong></td>' +
            '<td class="mono">' + c.value + '</td>' +
            '<td><span class="oph-stage-pill" data-stage="' + c.stage + '">' + c.stageLabel + '</span></td></tr>';
        }).join('');
      }
      if (outPsdNote) {
        outPsdNote.textContent = res.psdNote || '';
        outPsdNote.hidden = !res.psdNote;
      }

      copyText = (en ? 'CalcFisio — Glaucoma Staging (HPA)\n' : 'CalcFisio — Estadificación de Glaucoma (HPA)\n') +
        (en ? 'Program: ' : 'Programa: ') + res.program + '\n' +
        (en ? 'Stage: ' : 'Estadio: ') + res.stageLabel + '\n' +
        (en ? 'Drivers: ' : 'Criterio determinante: ') + res.drivers.join(', ');
    }

    [mdEl, psdEl, p5El, p1El].forEach(function (el) { if (el) el.addEventListener('input', render); });
    c5Radios.forEach(function (r) { r.addEventListener('change', render); });
    if (copyBtn) copyBtn.addEventListener('click', function () { utils.copyToClipboard(copyText, copyBtn); });
    render();
  }

  function mountHcqDosing() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var sexBtns = Array.prototype.slice.call(document.querySelectorAll('[data-hcq-sex]'));
    var wtEl = document.getElementById('hcq-weight');
    var wtUnitEl = document.getElementById('hcq-weight-unit');
    var htEl = document.getElementById('hcq-height');
    var htUnitEl = document.getElementById('hcq-height-unit');
    var doseEl = document.getElementById('hcq-dose');
    var yearsEl = document.getElementById('hcq-years');
    var rfRenal = document.getElementById('hcq-rf-renal');
    var rfTam = document.getElementById('hcq-rf-tamoxifen');
    var rfMac = document.getElementById('hcq-rf-macula');
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-hcq-dose]'));

    var outRiskBadge = document.getElementById('hcq-risk-badge');
    var outAbw = document.getElementById('hcq-out-abw');
    var outAbwMax = document.getElementById('hcq-out-abw-max');
    var outIbw = document.getElementById('hcq-out-ibw');
    var outIbwVal = document.getElementById('hcq-out-ibw-val');
    var outIbwMax = document.getElementById('hcq-out-ibw-max');
    var outSchedule = document.getElementById('hcq-out-schedule');
    var outCum = document.getElementById('hcq-out-cum');
    var outScreen = document.getElementById('hcq-out-screen');
    var errEl = document.getElementById('hcq-error');
    var copyBtn = document.getElementById('copy-result');

    if (!wtEl || !outAbw) return;

    var sex = 'female';
    var copyText = '';

    sexBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        sex = b.dataset.hcqSex;
        sexBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        doseEl.value = b.dataset.hcqDose;
        render();
      });
    });

    function render() {
      var wtRaw = parseNum(wtEl.value);
      var htRaw = parseNum(htEl.value);
      var wtKg = wtRaw !== null && wtUnitEl && wtUnitEl.value === 'lb' ? wtRaw * 0.453592 : wtRaw;
      var htCm = htRaw !== null && htUnitEl && htUnitEl.value === 'in' ? htRaw * 2.54 : htRaw;

      var res = computeHydroxychloroquine({
        sex: sex,
        weightKg: wtKg,
        heightCm: htCm,
        dailyDoseMg: parseNum(doseEl.value),
        years: parseNum(yearsEl.value) || 0,
        riskFactors: {
          renalDisease: Boolean(rfRenal && rfRenal.checked),
          tamoxifen: Boolean(rfTam && rfTam.checked),
          maculopathy: Boolean(rfMac && rfMac.checked)
        },
        lang: activeLang
      });

      if (!res.valid) {
        if (errEl) { errEl.textContent = res.error; errEl.hidden = false; }
        outAbw.textContent = '—';
        copyText = '';
        return;
      }

      if (errEl) errEl.hidden = true;
      outAbw.textContent = fmt(res.abwDosePerKg, 2, activeLang) + ' mg/kg/d';
      if (outAbwMax) outAbwMax.textContent = fmt(res.abwMaxCapped, 0, activeLang) + ' mg/d' + (res.abwExceeds ? (en ? ' (EXCEEDED)' : ' (EXCEDIDA)') : ' (OK)');
      if (outIbw) outIbw.textContent = fmt(res.ibwDosePerKg, 2, activeLang) + ' mg/kg/d';
      if (outIbwVal) outIbwVal.textContent = fmt(res.ibwKg, 1, activeLang) + ' kg';
      if (outIbwMax) outIbwMax.textContent = fmt(res.ibwMaxRaw, 0, activeLang) + ' mg/d';
      if (outRiskBadge) {
        outRiskBadge.textContent = res.riskTier.label;
        outRiskBadge.dataset.status = res.riskTier.status;
      }
      if (outSchedule) {
        outSchedule.innerHTML = '<strong>' + (en ? 'Suggested weekly 200 mg regimen: ' : 'Esquema semanal sugerido (200 mg): ') + '</strong>' +
          res.maxTabsPerWeek + (en ? ' tabs/week → ' : ' comp./semana → ') + res.schedulePattern +
          ' (' + (en ? 'avg ' : 'prom. ') + fmt(res.avgDailyFromTabs, 0, activeLang) + ' mg/d · ' + fmt(res.avgMgPerKg, 2, activeLang) + ' mg/kg/d).';
      }
      if (outCum) outCum.textContent = fmt(res.cumulativeGrams, 0, activeLang) + ' g';
      if (outScreen) outScreen.textContent = res.screeningText;

      copyText = (en ? 'CalcFisio — Hydroxychloroquine Dosing\n' : 'CalcFisio — Dosis de Hidroxicloroquina\n') +
        'AAO 2016 (' + (en ? 'ABW' : 'PR') + '): ' + fmt(res.abwDosePerKg, 2, activeLang) + ' mg/kg/d (' + (en ? 'max ' : 'máx. ') + fmt(res.abwMaxCapped, 0, activeLang) + ' mg/d)\n' +
        'AAO 2011 (' + (en ? 'IBW ' : 'PI ') + fmt(res.ibwKg, 1, activeLang) + ' kg): ' + fmt(res.ibwDosePerKg, 2, activeLang) + ' mg/kg/d\n' +
        res.weeklySummary + '\n' +
        res.riskTier.label;
    }

    [wtEl, wtUnitEl, htEl, htUnitEl, doseEl, yearsEl].forEach(function (el) {
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', render);
    });
    [rfRenal, rfTam, rfMac].forEach(function (el) {
      if (el) el.addEventListener('change', render);
    });
    if (copyBtn) copyBtn.addEventListener('click', function () { utils.copyToClipboard(copyText, copyBtn); });
    render();
  }

  function mountSteroidTaper() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var drugSel = document.getElementById('st-drug');
    var drugCustom = document.getElementById('st-drug-custom');
    var eyeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-st-eye]'));
    var freqSel = document.getElementById('st-freq');
    var stepDaysEl = document.getElementById('st-step-days');
    var stepPresetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-st-days]'));
    var dateEl = document.getElementById('st-date');
    var qodEl = document.getElementById('st-qod');
    var printBtn = document.getElementById('st-print');
    var copyBtn = document.getElementById('copy-result');

    var printTitle = document.getElementById('st-print-title');
    var printMeta = document.getElementById('st-print-meta');
    var outSummary = document.getElementById('st-summary');
    var outBottles = document.getElementById('st-bottles');
    var outDays = document.getElementById('st-total-days');
    var outTable = document.getElementById('st-table-body');
    var errEl = document.getElementById('st-error');

    if (!freqSel || !outTable) return;

    // Default start date to today (local formatted YYYY-MM-DD)
    if (dateEl && !dateEl.value) {
      var now = new Date();
      dateEl.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    var eye = 'OD';
    var copyText = '';

    eyeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        eye = b.dataset.stEye;
        eyeBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });

    stepPresetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        stepDaysEl.value = b.dataset.stDays;
        render();
      });
    });

    function render() {
      var isCustom = drugSel && drugSel.value === 'custom';
      if (drugCustom) drugCustom.hidden = !isCustom;
      var drugName = isCustom
        ? ((drugCustom && drugCustom.value.trim()) || (en ? 'Topical corticosteroid' : 'Corticoide tópico'))
        : (drugSel ? drugSel.value : (en ? 'Prednisolone acetate 1%' : 'Acetato de prednisolona 1%'));

      var res = buildSteroidTaperSchedule({
        drug: drugName,
        eye: eye,
        startFreqId: freqSel.value,
        stepDays: parseNum(stepDaysEl.value),
        startDateIso: dateEl ? dateEl.value : '',
        includeAlternateDay: Boolean(qodEl && qodEl.checked),
        lang: activeLang
      });

      if (!res.valid) {
        if (errEl) { errEl.textContent = res.error; errEl.hidden = false; }
        copyText = '';
        return;
      }

      if (errEl) errEl.hidden = true;
      if (outSummary) outSummary.textContent = res.startDisplay + ' → ' + res.endDisplay;
      if (outDays) outDays.textContent = res.totalDays + (en ? ' days (' : ' días (') + fmt(res.totalWeeks, 1, activeLang) + (en ? ' wks)' : ' sem.)');
      if (outBottles) outBottles.textContent = res.estimatedBottles5ml + ' × 5 mL (~' + res.totalDrops + (en ? ' drops)' : ' gotas)');

      if (printTitle) printTitle.textContent = (en ? 'Topical Steroid Taper Schedule — ' : 'Esquema de Descenso de Corticoide Tópico — ') + res.drug;
      if (printMeta) printMeta.textContent = (en ? 'Eye: ' : 'Ojo: ') + res.eye + ' · ' + res.startDisplay + ' → ' + res.endDisplay + ' (' + res.totalDays + (en ? ' days' : ' días') + ')';

      outTable.innerHTML = res.rows.map(function (r) {
        return '<tr>' +
          '<td class="mono">' + r.index + '</td>' +
          '<td><strong>' + r.label + '</strong></td>' +
          '<td class="mono">' + r.startDisplay + ' – ' + r.endDisplay + '</td>' +
          '<td class="mono">' + r.days + (en ? ' d' : ' d') + '</td>' +
          '<td style="text-align:center;"><span class="oph-taper-check" aria-hidden="true"></span></td>' +
          '</tr>';
      }).join('');

      var lines = [
        (en ? 'Topical Steroid Taper Schedule' : 'Esquema de descenso de corticoide tópico'),
        (en ? 'Medication: ' : 'Medicación: ') + res.drug + ' · ' + (en ? 'Eye: ' : 'Ojo: ') + res.eye,
        (en ? 'Total: ' : 'Total: ') + res.totalDays + (en ? ' days (' : ' días (') + res.startDisplay + ' → ' + res.endDisplay + ')'
      ];
      res.rows.forEach(function (r) {
        lines.push(r.index + '. ' + r.label + ' — ' + r.startDisplay + (en ? ' to ' : ' al ') + r.endDisplay + ' (' + r.days + ' d)');
      });
      lines.push((en ? 'Estimated bottles (5 mL): ' : 'Frascos estimados (5 mL): ') + res.estimatedBottles5ml + ' (~' + res.totalDrops + (en ? ' drops)' : ' gotas)'));
      copyText = lines.join('\n');
    }

    [drugSel, drugCustom, freqSel, stepDaysEl, dateEl, qodEl].forEach(function (el) {
      if (!el) return;
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'date' ? 'change' : 'input', render);
    });
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
    if (copyBtn) copyBtn.addEventListener('click', function () { utils.copyToClipboard(copyText, copyBtn); });

    render();
  }

  function mountOsdi() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var container = document.getElementById('osdi-questions');
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-osdi-preset]'));
    var clearBtn = document.getElementById('osdi-clear');
    var outScore = document.getElementById('osdi-out-score');
    var outBadge = document.getElementById('osdi-badge');
    var outFormula = document.getElementById('osdi-formula');
    var outBarA = document.getElementById('osdi-bar-a');
    var outBarB = document.getElementById('osdi-bar-b');
    var outBarC = document.getElementById('osdi-bar-c');
    var outValA = document.getElementById('osdi-val-a');
    var outValB = document.getElementById('osdi-val-b');
    var outValC = document.getElementById('osdi-val-c');
    var copyBtn = document.getElementById('copy-result');

    if (!container || !outScore) return;

    var answers = [0, 1, 0, 0, 0, 0, 'na', 1, 0, 1, 0, 1];
    var copyText = '';

    var groupTitles = {
      A: en ? 'A. Ocular Symptoms (last week)' : 'A. Síntomas oculares (última semana)',
      B: en ? 'B. Vision-Related Function' : 'B. Limitación funcional visual',
      C: en ? 'C. Environmental Triggers' : 'C. Desencadenantes ambientales'
    };

    var labels = en
      ? ['0 · Never', '1 · Some', '2 · Half', '3 · Most', '4 · All']
      : ['0 · Nunca', '1 · A veces', '2 · Mitad', '3 · Casi siempre', '4 · Siempre'];

    function buildQuestions() {
      var html = '';
      var currentGroup = '';
      OSDI_QUESTIONS.forEach(function (q, idx) {
        if (q.group !== currentGroup) {
          if (currentGroup) html += '</div>';
          currentGroup = q.group;
          html += '<div class="oph-osdi-group"><div class="oph-osdi-group__title">' + groupTitles[currentGroup] + '</div>';
        }
        html += '<div class="oph-osdi-item" data-osdi-idx="' + idx + '">' +
          '<div class="oph-osdi-item__label">' + (idx + 1) + '. ' + (en ? q.en : q.es) + '</div>' +
          '<div class="oph-osdi-options">';
        for (var v = 0; v <= 4; v++) {
          html += '<button type="button" class="oph-osdi-opt" data-val="' + v + '" aria-pressed="false">' + labels[v] + '</button>';
        }
        if (q.allowNa) {
          html += '<button type="button" class="oph-osdi-opt oph-osdi-opt--na" data-val="na" aria-pressed="false">N/A</button>';
        }
        html += '</div></div>';
      });
      html += '</div>';
      container.innerHTML = html;

      Array.prototype.slice.call(container.querySelectorAll('.oph-osdi-item')).forEach(function (row) {
        var idx = Number(row.dataset.osdiIdx);
        Array.prototype.slice.call(row.querySelectorAll('.oph-osdi-opt')).forEach(function (btn) {
          btn.addEventListener('click', function () {
            answers[idx] = btn.dataset.val === 'na' ? 'na' : Number(btn.dataset.val);
            syncButtons();
            render();
          });
        });
      });
    }

    function syncButtons() {
      Array.prototype.slice.call(container.querySelectorAll('.oph-osdi-item')).forEach(function (row) {
        var idx = Number(row.dataset.osdiIdx);
        var cur = answers[idx];
        Array.prototype.slice.call(row.querySelectorAll('.oph-osdi-opt')).forEach(function (btn) {
          var v = btn.dataset.val === 'na' ? 'na' : Number(btn.dataset.val);
          var sel = cur === v;
          btn.classList.toggle('is-selected', sel);
          btn.setAttribute('aria-pressed', String(sel));
        });
      });
    }

    function updateBar(fillEl, valEl, val) {
      if (fillEl) fillEl.style.width = (val !== null ? Math.min(100, val).toFixed(1) : '0') + '%';
      if (valEl) valEl.textContent = val !== null ? fmt(val, 0, activeLang) : '—';
    }

    function render() {
      var res = computeOsdiScore(answers, activeLang);
      outScore.textContent = res.score !== null ? fmt(res.score, 1, activeLang) : '—';
      if (outBadge) {
        outBadge.textContent = res.classification.label;
        outBadge.dataset.status = res.classification.status;
      }
      if (outFormula) {
        outFormula.textContent = res.valid
          ? 'OSDI = (' + res.sum + ' × 25) / ' + res.answeredCount + ' = ' + fmt(res.score, 1, activeLang) +
            '  (N/A: ' + res.naCount + ')'
          : (en ? 'Select at least one answer to calculate.' : 'Respondé al menos una pregunta para calcular.');
      }
      updateBar(outBarA, outValA, res.subscales.A);
      updateBar(outBarB, outValB, res.subscales.B);
      updateBar(outBarC, outValC, res.subscales.C);

      copyText = res.valid
        ? (en ? 'CalcFisio — OSDI Dry Eye Score\n' : 'CalcFisio — Puntaje OSDI (Ojo Seco)\n') +
          'OSDI: ' + fmt(res.score, 1, activeLang) + ' / 100 — ' + res.classification.label + '\n' +
          (en ? 'Answered: ' : 'Respondidas: ') + res.answeredCount + ' · N/A: ' + res.naCount + (en ? ' · Sum: ' : ' · Suma: ') + res.sum
        : '';
    }

    var presets = {
      normal: [0, 1, 0, 0, 0, 0, 'na', 1, 0, 0, 0, 0],
      mild: [1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1],
      moderate: [1, 2, 1, 1, 1, 1, 'na', 2, 1, 1, 1, 1],
      severe: [3, 3, 2, 2, 2, 2, 3, 3, 2, 3, 3, 3]
    };

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var p = presets[b.dataset.osdiPreset];
        if (!p) return;
        answers = p.slice();
        syncButtons();
        render();
      });
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        answers = OSDI_QUESTIONS.map(function () { return null; });
        syncButtons();
        render();
      });
    }

    if (copyBtn) copyBtn.addEventListener('click', function () { utils.copyToClipboard(copyText, copyBtn); });

    buildQuestions();
    syncButtons();
    render();
  }

  function autoMount() {
    if (typeof document === 'undefined' || !document.body) return;
    var id = document.body.dataset.calcId;
    if (id === 'cct-iop') mountCctIop();
    else if (id === 'glaucoma-hpa') mountGlaucomaHPA();
    else if (id === 'hcq-dosing') mountHcqDosing();
    else if (id === 'steroid-taper') mountSteroidTaper();
    else if (id === 'osdi-dry-eye') mountOsdi();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  return {
    OSDI_QUESTIONS: OSDI_QUESTIONS,
    TAPER_STEPS: TAPER_STEPS,
    computeAdjustedIOP: computeAdjustedIOP,
    stageGlaucomaHPA: stageGlaucomaHPA,
    computeHydroxychloroquine: computeHydroxychloroquine,
    buildSteroidTaperSchedule: buildSteroidTaperSchedule,
    computeOsdiScore: computeOsdiScore
  };
});
