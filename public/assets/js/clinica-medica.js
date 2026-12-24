/**
 * CalcFisio — Calculadoras de Clínica Médica (PAM y TFG CKD-EPI 2021 sin factor racial)
 * Compatible con navegador (window.CalcFisioClinica) y Node.js (UMD).
 */
(function (root, factory) {
  var utils = null;
  if (typeof module !== 'undefined' && module.exports) {
    try { utils = require('./calc-utils.js'); } catch (_) {}
  }
  if (!utils && root && root.CalcFisioUtils) utils = root.CalcFisioUtils;

  var api = factory(utils);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalcFisioClinica = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (UTILS) {
  'use strict';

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

  /**
   * Presión Arterial Media (PAM), Presión de Pulso y variante ajustada por FC (Razminia).
   */
  function calcMap(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var sbp = Number(input && input.sbp);
    var dbp = Number(input && input.dbp);
    var hrRaw = input && input.hr !== undefined && input.hr !== null && input.hr !== '' ? Number(input.hr) : null;

    if (!Number.isFinite(sbp) || !Number.isFinite(dbp) || sbp <= 0 || dbp <= 0) {
      return { valid: false, error: isEn ? 'Enter positive systolic and diastolic blood pressure values.' : 'Ingresá valores positivos de presión sistólica y diastólica.' };
    }
    if (sbp <= dbp) {
      return { valid: false, error: isEn ? 'Systolic BP must be greater than diastolic BP.' : 'La presión sistólica (PAS) debe ser mayor que la diastólica (PAD).' };
    }

    var pp = sbp - dbp;
    var map = (sbp + 2 * dbp) / 3;
    var mapHr = null;
    if (hrRaw !== null && Number.isFinite(hrRaw) && hrRaw >= 30 && hrRaw <= 220) {
      mapHr = dbp + (0.33 + 0.0012 * hrRaw) * pp;
    }

    var interp;
    if (map < 65) {
      interp = {
        tone: 'danger',
        label: isEn ? 'Hypoperfusion (< 65 mmHg)' : 'Hipoperfusión (< 65 mmHg)',
        desc: isEn
          ? 'Below the usual organ perfusion target (≥ 65 mmHg). Assess clinical context and urgency.'
          : 'Por debajo del objetivo habitual de perfusión orgánica (≥ 65 mmHg). Valorar contexto clínico.'
      };
    } else if (map < 70) {
      interp = {
        tone: 'warn',
        label: isEn ? 'Low-normal / borderline' : 'Límite inferior de perfusión',
        desc: isEn
          ? 'Close to the lower limit of autoregulation; monitor closely in acutely ill or hypertensive patients.'
          : 'Cercana al límite inferior de autorregulación; controlar según situación clínica.'
      };
    } else if (map <= 100) {
      interp = {
        tone: 'ok',
        label: isEn ? 'Physiological range (70–100 mmHg)' : 'Rango fisiológico (70–100 mmHg)',
        desc: isEn
          ? 'Adequate expected mean arterial pressure for systemic organ perfusion.'
          : 'Presión media esperada adecuada para la perfusión sistémica.'
      };
    } else if (map <= 110) {
      interp = {
        tone: 'warn',
        label: isEn ? 'Elevated MAP (101–110 mmHg)' : 'PAM elevada (101–110 mmHg)',
        desc: isEn
          ? 'Above the typical resting physiological band; correlate with serial BP readings.'
          : 'Por encima del rango habitual en reposo; correlacionar con mediciones seriadas.'
      };
    } else {
      interp = {
        tone: 'danger',
        label: isEn ? 'Markedly elevated (> 110 mmHg)' : 'PAM marcadamente elevada (> 110 mmHg)',
        desc: isEn
          ? 'High afterload / perfusion pressure; evaluate for hypertensive urgency or emergency signs.'
          : 'Poscarga elevada; descartar signos de daño agudo de órgano blanco según clínica.'
      };
    }

    return {
      valid: true,
      sbp: sbp,
      dbp: dbp,
      hr: mapHr !== null ? hrRaw : null,
      pp: pp,
      map: map,
      mapHr: mapHr,
      interpretation: interp
    };
  }

  /**
   * TFG estimada mediante ecuación CKD-EPI 2021 (creatinina, sin factor racial).
   */
  function calcEgfrCkdEpi2021(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var age = Number(input && input.age);
    var sex = input && input.sex === 'female' ? 'female' : 'male';
    var rawCr = Number(input && input.creatinine);
    var unit = input && input.unit === 'umol_l' ? 'umol_l' : 'mg_dl';

    if (!Number.isFinite(age) || age < 18 || age > 115) {
      return { valid: false, error: isEn ? 'CKD-EPI 2021 applies to adults aged 18–115 years.' : 'CKD-EPI 2021 aplica a adultos entre 18 y 115 años.' };
    }
    if (!Number.isFinite(rawCr) || rawCr <= 0) {
      return { valid: false, error: isEn ? 'Enter a positive serum creatinine value.' : 'Ingresá un valor positivo de creatinina sérica.' };
    }

    var scrMgDl = unit === 'umol_l' ? rawCr / 88.4 : rawCr;
    var scrUmolL = scrMgDl * 88.4;
    if (scrMgDl < 0.1 || scrMgDl > 25) {
      return { valid: false, error: isEn ? 'Creatinine looks out of physiological range (0.1–25 mg/dL).' : 'La creatinina está fuera del rango fisiológico habitual (0,1–25 mg/dL).' };
    }

    var isFemale = sex === 'female';
    var kappa = isFemale ? 0.7 : 0.9;
    var alpha = isFemale ? -0.241 : -0.302;
    var sexFactor = isFemale ? 1.012 : 1.0;

    var ratio = scrMgDl / kappa;
    var minPart = Math.pow(Math.min(ratio, 1), alpha);
    var maxPart = Math.pow(Math.max(ratio, 1), -1.2);
    var agePart = Math.pow(0.9938, age);
    var egfr = 142 * minPart * maxPart * agePart * sexFactor;

    var stage;
    if (egfr >= 90) {
      stage = {
        code: 'G1',
        tone: 'ok',
        label: isEn ? 'Normal or high' : 'Normal o alto',
        range: '≥ 90'
      };
    } else if (egfr >= 60) {
      stage = {
        code: 'G2',
        tone: 'info',
        label: isEn ? 'Mildly decreased' : 'Levemente disminuido',
        range: '60–89'
      };
    } else if (egfr >= 45) {
      stage = {
        code: 'G3a',
        tone: 'warn',
        label: isEn ? 'Mildly to moderately decreased' : 'Descenso leve a moderado',
        range: '45–59'
      };
    } else if (egfr >= 30) {
      stage = {
        code: 'G3b',
        tone: 'warn',
        label: isEn ? 'Moderately to severely decreased' : 'Descenso moderado a grave',
        range: '30–44'
      };
    } else if (egfr >= 15) {
      stage = {
        code: 'G4',
        tone: 'danger',
        label: isEn ? 'Severely decreased' : 'Descenso grave',
        range: '15–29'
      };
    } else {
      stage = {
        code: 'G5',
        tone: 'danger',
        label: isEn ? 'Kidney failure' : 'Falla renal',
        range: '< 15'
      };
    }

    return {
      valid: true,
      age: age,
      sex: sex,
      scrMgDl: scrMgDl,
      scrUmolL: scrUmolL,
      kappa: kappa,
      alpha: alpha,
      sexFactor: sexFactor,
      ratio: ratio,
      minPart: minPart,
      maxPart: maxPart,
      agePart: agePart,
      egfr: egfr,
      stage: stage
    };
  }

  function toneBadgeClass(tone) {
    if (tone === 'ok') return 'status-badge--ok';
    if (tone === 'warn') return 'status-badge--warn';
    if (tone === 'danger') return 'status-badge--danger';
    return 'status-badge--info';
  }

  function initMapDom() {
    var form = document.getElementById('map-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var sbpIn = document.getElementById('map-sbp');
    var dbpIn = document.getElementById('map-dbp');
    var hrIn = document.getElementById('map-hr');
    var valueEl = document.getElementById('map-value');
    var ppEl = document.getElementById('map-pp');
    var hrAdjEl = document.getElementById('map-hr-adj');
    var hrAdjWrap = document.getElementById('map-hr-adj-wrap');
    var badgeEl = document.getElementById('map-badge');
    var descEl = document.getElementById('map-desc');
    var formulaEl = document.getElementById('map-formula-live');
    var errEl = document.getElementById('map-error');
    var copyBtn = document.getElementById('map-copy');

    var lastRes = null;

    function update() {
      var res = calcMap({
        sbp: parseNum(sbpIn.value),
        dbp: parseNum(dbpIn.value),
        hr: hrIn && hrIn.value.trim() !== '' ? parseNum(hrIn.value) : null,
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valueEl) valueEl.textContent = '—';
        if (ppEl) ppEl.textContent = '—';
        if (hrAdjWrap) hrAdjWrap.hidden = true;
        if (badgeEl) { badgeEl.className = 'status-badge'; badgeEl.textContent = '—'; }
        if (descEl) descEl.textContent = '';
        if (formulaEl) formulaEl.textContent = '';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valueEl) valueEl.textContent = fmtNum(res.map, 1, lang);
      if (ppEl) ppEl.textContent = fmtNum(res.pp, 0, lang) + ' mmHg';
      if (hrAdjWrap) hrAdjWrap.hidden = res.mapHr === null;
      if (hrAdjEl && res.mapHr !== null) hrAdjEl.textContent = fmtNum(res.mapHr, 1, lang) + ' mmHg';
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.interpretation.tone);
        badgeEl.textContent = res.interpretation.label;
      }
      if (descEl) descEl.textContent = res.interpretation.desc;
      if (formulaEl) {
        formulaEl.textContent = (isEn ? 'MAP = (' : 'PAM = (') + fmtNum(res.sbp, 0, lang) + ' + 2 × ' + fmtNum(res.dbp, 0, lang) + ') / 3 = ' + fmtNum(res.map, 1, lang) + ' mmHg';
      }
    }

    document.querySelectorAll('[data-map-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (sbpIn) sbpIn.value = btn.dataset.sbp || '';
        if (dbpIn) dbpIn.value = btn.dataset.dbp || '';
        if (hrIn) hrIn.value = btn.dataset.hr || '';
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = (isEn ? 'MAP: ' : 'PAM: ') + fmtNum(lastRes.map, 1, lang) + ' mmHg'
          + ' (' + fmtNum(lastRes.sbp, 0, lang) + '/' + fmtNum(lastRes.dbp, 0, lang) + ' mmHg, '
          + (isEn ? 'PP: ' : 'PP: ') + fmtNum(lastRes.pp, 0, lang) + ' mmHg) — ' + lastRes.interpretation.label;
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    update();
  }

  function initEgfrDom() {
    var form = document.getElementById('egfr-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var ageIn = document.getElementById('egfr-age');
    var crIn = document.getElementById('egfr-cr');
    var unitSel = document.getElementById('egfr-unit');
    var sexBtns = document.querySelectorAll('[data-egfr-sex]');
    var valueEl = document.getElementById('egfr-value');
    var stageEl = document.getElementById('egfr-stage');
    var badgeEl = document.getElementById('egfr-badge');
    var crConvEl = document.getElementById('egfr-cr-conv');
    var formulaEl = document.getElementById('egfr-formula-live');
    var errEl = document.getElementById('egfr-error');
    var copyBtn = document.getElementById('egfr-copy');

    var sex = 'male';
    var lastRes = null;

    function update() {
      var res = calcEgfrCkdEpi2021({
        age: parseNum(ageIn.value),
        sex: sex,
        creatinine: parseNum(crIn.value),
        unit: unitSel ? unitSel.value : 'mg_dl',
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valueEl) valueEl.textContent = '—';
        if (stageEl) stageEl.textContent = '—';
        if (badgeEl) { badgeEl.className = 'status-badge'; badgeEl.textContent = '—'; }
        if (crConvEl) crConvEl.textContent = '—';
        if (formulaEl) formulaEl.textContent = '';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valueEl) valueEl.textContent = fmtNum(res.egfr, 1, lang);
      if (stageEl) stageEl.textContent = res.stage.code + ' (' + res.stage.range + ')';
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.stage.tone);
        badgeEl.textContent = res.stage.code + ' · ' + res.stage.label;
      }
      if (crConvEl) {
        crConvEl.textContent = unitSel && unitSel.value === 'umol_l'
          ? fmtNum(res.scrMgDl, 2, lang) + ' mg/dL'
          : fmtNum(res.scrUmolL, 0, lang) + ' µmol/L';
      }
      if (formulaEl) {
        formulaEl.textContent = '142 × min(' + fmtNum(res.scrMgDl, 2, lang) + '/' + fmtNum(res.kappa, 1, lang) + ', 1)^(' + fmtNum(res.alpha, 3, lang) + ')'
          + ' × max(' + fmtNum(res.scrMgDl, 2, lang) + '/' + fmtNum(res.kappa, 1, lang) + ', 1)^(-1.200)'
          + ' × 0.9938^' + fmtNum(res.age, 0, lang)
          + (res.sexFactor !== 1 ? ' × 1.012' : '')
          + ' = ' + fmtNum(res.egfr, 1, lang) + ' mL/min/1.73m²';
      }
    }

    sexBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        sex = btn.dataset.egfrSex === 'female' ? 'female' : 'male';
        sexBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        update();
      });
    });

    if (unitSel) {
      var prevUnit = unitSel.value;
      unitSel.addEventListener('change', function () {
        var cur = parseNum(crIn.value);
        if (cur !== null && cur > 0 && unitSel.value !== prevUnit) {
          var next = unitSel.value === 'umol_l' ? cur * 88.4 : cur / 88.4;
          crIn.value = UTILS && UTILS.formatInputValue
            ? UTILS.formatInputValue(next, unitSel.value === 'umol_l' ? 0 : 2)
            : String(Number(next.toFixed(unitSel.value === 'umol_l' ? 0 : 2)));
        }
        prevUnit = unitSel.value;
        update();
      });
    }

    document.querySelectorAll('[data-egfr-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (ageIn) ageIn.value = btn.dataset.age || '';
        if (unitSel) { unitSel.value = 'mg_dl'; }
        if (crIn) crIn.value = btn.dataset.cr || '';
        sex = btn.dataset.sex === 'female' ? 'female' : 'male';
        sexBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.egfrSex === sex)); });
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = (isEn ? 'eGFR (CKD-EPI 2021): ' : 'TFG (CKD-EPI 2021): ') + fmtNum(lastRes.egfr, 1, lang)
          + ' mL/min/1.73m² · KDIGO ' + lastRes.stage.code + ' (' + lastRes.stage.label + ')';
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
  }

  /**
   * 3. Clearance de Creatinina (Cockcroft-Gault) con ABW, IBW (Devine) y AjBW.
   */
  function calcCockcroftGault(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var age = Number(input && input.age);
    var sex = input && input.sex === 'female' ? 'female' : 'male';
    var rawWt = Number(input && input.weightKg);
    var wtUnit = input && input.weightUnit === 'lb' ? 'lb' : 'kg';
    var rawHt = input && input.heightCm !== undefined && input.heightCm !== null && input.heightCm !== '' ? Number(input.heightCm) : null;
    var htUnit = input && input.heightUnit === 'in' ? 'in' : 'cm';
    var rawCr = Number(input && input.creatinine);
    var crUnit = input && input.crUnit === 'umol_l' ? 'umol_l' : 'mg_dl';

    if (!Number.isFinite(age) || age < 18 || age > 115) {
      return { valid: false, error: isEn ? 'Cockcroft-Gault applies to adults aged 18–115 years.' : 'Cockcroft-Gault aplica a adultos entre 18 y 115 años.' };
    }
    if (!Number.isFinite(rawWt) || rawWt <= 0) {
      return { valid: false, error: isEn ? 'Enter a valid positive body weight.' : 'Ingresá un peso corporal positivo válido.' };
    }
    if (!Number.isFinite(rawCr) || rawCr <= 0) {
      return { valid: false, error: isEn ? 'Enter a valid positive serum creatinine.' : 'Ingresá un valor positivo de creatinina sérica.' };
    }

    var abw = wtUnit === 'lb' ? rawWt * 0.45359237 : rawWt;
    var scrMgDl = crUnit === 'umol_l' ? rawCr / 88.4 : rawCr;
    var scrUmolL = scrMgDl * 88.4;
    if (scrMgDl < 0.1 || scrMgDl > 25) {
      return { valid: false, error: isEn ? 'Creatinine looks out of range (0.1–25 mg/dL).' : 'La creatinina está fuera del rango habitual (0,1–25 mg/dL).' };
    }

    var isFemale = sex === 'female';
    var sexFactor = isFemale ? 0.85 : 1.0;
    function cg(w) { return (((140 - age) * w) / (72 * scrMgDl)) * sexFactor; }

    var crClActual = cg(abw);
    var heightCm = null;
    var ibw = null;
    var ajbw = null;
    var crClIdeal = null;
    var crClAdjusted = null;
    var heightExtrapolated = false;
    var recommendedKey = 'actual';
    var recommendedLabel = isEn ? 'Actual body weight (ABW)' : 'Peso real (ABW)';
    var recommendedReason = isEn ? 'Enter height to compare with Devine ideal/adjusted weight.' : 'Ingresá la talla para comparar con peso ideal y ajustado.';
    var primary = crClActual;

    if (rawHt !== null && Number.isFinite(rawHt) && rawHt > 0) {
      heightCm = htUnit === 'in' ? rawHt * 2.54 : rawHt;
      if (heightCm >= 120 && heightCm <= 230) {
        var heightIn = heightCm / 2.54;
        heightExtrapolated = heightCm < 152.4;
        ibw = Math.max(20, (isFemale ? 45.5 : 50) + 2.3 * (heightIn - 60));
        ajbw = ibw + 0.4 * (abw - ibw);
        crClIdeal = cg(ibw);
        crClAdjusted = cg(ajbw);

        if (abw < ibw) {
          recommendedKey = 'actual';
          primary = crClActual;
          recommendedLabel = isEn ? 'Actual body weight (ABW)' : 'Peso real (ABW)';
          recommendedReason = isEn ? 'ABW is below IBW — use actual body weight.' : 'El peso real es menor que el peso ideal: se recomienda usar peso real.';
        } else if (abw > 1.2 * ibw) {
          recommendedKey = 'adjusted';
          primary = crClAdjusted;
          recommendedLabel = isEn ? 'Adjusted body weight (AjBW)' : 'Peso ajustado (AjBW)';
          recommendedReason = isEn ? 'ABW exceeds 120% of IBW — adjusted weight avoids overestimation.' : 'El peso real supera el 120% del ideal: el peso ajustado evita sobreestimar.';
        } else {
          recommendedKey = 'ideal';
          primary = crClIdeal;
          recommendedLabel = isEn ? 'Ideal body weight (IBW)' : 'Peso ideal (IBW)';
          recommendedReason = isEn ? 'ABW is between 100% and 120% of IBW (close to actual weight).' : 'El peso real está entre 100% y 120% del ideal (valores muy cercanos).';
        }
      }
    }

    var tier;
    if (primary >= 90) {
      tier = { tone: 'ok', label: isEn ? 'Normal / high (≥ 90 mL/min)' : 'Normal o alto (≥ 90 mL/min)' };
    } else if (primary >= 60) {
      tier = { tone: 'info', label: isEn ? 'Mildly reduced (60–89)' : 'Levemente disminuido (60–89)' };
    } else if (primary >= 30) {
      tier = { tone: 'warn', label: isEn ? 'Moderate (30–59) — check renal dosing' : 'Moderado (30–59) — ajustar dosis' };
    } else if (primary >= 15) {
      tier = { tone: 'danger', label: isEn ? 'Severely reduced (15–29)' : 'Descenso grave (15–29)' };
    } else {
      tier = { tone: 'danger', label: isEn ? 'Kidney failure (< 15 mL/min)' : 'Falla renal (< 15 mL/min)' };
    }

    return {
      valid: true,
      age: age,
      sex: sex,
      sexFactor: sexFactor,
      abw: abw,
      heightCm: heightCm,
      heightExtrapolated: heightExtrapolated,
      scrMgDl: scrMgDl,
      scrUmolL: scrUmolL,
      ibw: ibw,
      ajbw: ajbw,
      crClActual: crClActual,
      crClIdeal: crClIdeal,
      crClAdjusted: crClAdjusted,
      recommendedKey: recommendedKey,
      recommendedLabel: recommendedLabel,
      recommendedReason: recommendedReason,
      primary: primary,
      tier: tier
    };
  }

  /**
   * 4. Excreción Fraccional de Sodio (FENa) y Urea (FEUrea).
   */
  function calcFenaFeurea(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var pNa = Number(input && input.pNa);
    var uNa = Number(input && input.uNa);
    var pCr = Number(input && input.pCr);
    var pCrUnit = input && input.pCrUnit === 'umol_l' ? 'umol_l' : 'mg_dl';
    var uCr = Number(input && input.uCr);
    var uCrUnit = input && input.uCrUnit === 'mmol_l' ? 'mmol_l' : 'mg_dl';
    var pUreaRaw = input && input.pUrea !== undefined && input.pUrea !== null && input.pUrea !== '' ? Number(input.pUrea) : null;
    var uUreaRaw = input && input.uUrea !== undefined && input.uUrea !== null && input.uUrea !== '' ? Number(input.uUrea) : null;
    var ureaType = input && input.ureaType === 'bun' ? 'bun' : 'urea';
    var ureaUnit = input && input.ureaUnit === 'mmol_l' ? 'mmol_l' : 'mg_dl';

    if (!Number.isFinite(pNa) || pNa <= 0 || !Number.isFinite(uNa) || uNa < 0 || !Number.isFinite(pCr) || pCr <= 0 || !Number.isFinite(uCr) || uCr <= 0) {
      return { valid: false, error: isEn ? 'Enter valid positive values for plasma/urine Na⁺ and creatinine.' : 'Ingresá valores válidos de sodio y creatinina en plasma y orina.' };
    }

    var pCrMgDl = pCrUnit === 'umol_l' ? pCr / 88.4 : pCr;
    var uCrMgDl = uCrUnit === 'mmol_l' ? uCr * 11.312 : uCr;
    var fena = ((uNa * pCrMgDl) / (pNa * uCrMgDl)) * 100;

    var fenaInterp;
    if (fena < 1) {
      fenaInterp = {
        tone: 'info',
        label: isEn ? 'Prerenal pattern (< 1%)' : 'Patrón prerrenal (< 1%)',
        desc: isEn ? 'Intact tubular sodium reabsorption (also seen in contrast nephropathy or early obstruction).' : 'Reabsorción tubular conservada de Na⁺ (también posible en contraste u obstrucción temprana).'
      };
    } else if (fena <= 2) {
      fenaInterp = {
        tone: 'warn',
        label: isEn ? 'Indeterminate zone (1–2%)' : 'Zona indeterminada (1–2%)',
        desc: isEn ? 'Overlaps prerenal and intrinsic injury; interpret with clinical picture and FEUrea.' : 'Superposición entre causas prerrenales e intrínsecas; integrar clínica y FEUrea.'
      };
    } else {
      fenaInterp = {
        tone: 'danger',
        label: isEn ? 'Intrinsic / ATN pattern (> 2%)' : 'Patrón renal intrínseco / NTA (> 2%)',
        desc: isEn ? 'Suggests acute tubular necrosis — or recent diuretic use (check FEUrea!).' : 'Sugiere necrosis tubular aguda — o uso reciente de diuréticos (¡evaluar FEUrea!).'
      };
    }

    var feurea = null;
    var feureaInterp = null;
    if (pUreaRaw !== null && uUreaRaw !== null && Number.isFinite(pUreaRaw) && pUreaRaw > 0 && Number.isFinite(uUreaRaw) && uUreaRaw >= 0) {
      var uFactor = ureaUnit === 'mmol_l' ? (ureaType === 'bun' ? 2.801 : 6.006) : 1;
      var pUreaMgDl = pUreaRaw * uFactor;
      var uUreaMgDl = uUreaRaw * uFactor;
      feurea = ((uUreaMgDl * pCrMgDl) / (pUreaMgDl * uCrMgDl)) * 100;
      if (feurea <= 35) {
        feureaInterp = {
          tone: 'info',
          label: isEn ? 'Prerenal (FEUrea ≤ 35%)' : 'Prerrenal (FEUrea ≤ 35%)',
          desc: isEn ? 'Reliable even in patients receiving loop or thiazide diuretics.' : 'Útil incluso bajo tratamiento con diuréticos de asa o tiazidas.'
        };
      } else if (feurea <= 50) {
        feureaInterp = {
          tone: 'warn',
          label: isEn ? 'Indeterminate (35–50%)' : 'Zona indeterminada (35–50%)',
          desc: isEn ? 'Interpret alongside clinical volume status and urine sediment.' : 'Correlacionar con estado de volemia y sedimento urinario.'
        };
      } else {
        feureaInterp = {
          tone: 'danger',
          label: isEn ? 'Intrinsic / ATN (> 50%)' : 'Renal intrínseca / NTA (> 50%)',
          desc: isEn ? 'Suggests impaired tubular reabsorption consistent with ATN.' : 'Sugiere daño tubular intrínseco compatible con NTA.'
        };
      }
    }

    return {
      valid: true,
      pNa: pNa,
      uNa: uNa,
      pCrMgDl: pCrMgDl,
      uCrMgDl: uCrMgDl,
      fena: fena,
      fenaInterp: fenaInterp,
      feurea: feurea,
      feureaInterp: feureaInterp
    };
  }

  /**
   * 5. Intervalo QT Corregido (QTc): Bazett, Fridericia, Framingham y Hodges.
   */
  function calcQtc(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var qtMs = Number(input && input.qtMs);
    var rateMode = input && input.rateMode === 'rr' ? 'rr' : 'hr';
    var sex = input && input.sex === 'female' ? 'female' : 'male';
    var hrVal;
    var rrSec;

    if (!Number.isFinite(qtMs) || qtMs < 150 || qtMs > 800) {
      return { valid: false, error: isEn ? 'QT interval should be between 150 and 800 ms.' : 'El intervalo QT debe estar entre 150 y 800 ms.' };
    }
    if (rateMode === 'rr') {
      var rrMs = Number(input && input.rrMs);
      if (!Number.isFinite(rrMs) || rrMs <= 0) {
        return { valid: false, error: isEn ? 'Enter a valid RR interval in ms.' : 'Ingresá un intervalo RR válido en ms.' };
      }
      rrSec = rrMs / 1000;
      hrVal = 60 / rrSec;
    } else {
      hrVal = Number(input && input.hr);
      if (!Number.isFinite(hrVal) || hrVal <= 0) {
        return { valid: false, error: isEn ? 'Enter a valid heart rate in bpm.' : 'Ingresá una frecuencia cardíaca válida en lpm.' };
      }
      rrSec = 60 / hrVal;
    }
    if (hrVal < 25 || hrVal > 250) {
      return { valid: false, error: isEn ? 'Heart rate must be between 25 and 250 bpm.' : 'La frecuencia cardíaca debe estar entre 25 y 250 lpm.' };
    }

    var bazett = qtMs / Math.sqrt(rrSec);
    var fridericia = qtMs / Math.cbrt(rrSec);
    var framingham = qtMs + 154 * (1 - rrSec);
    var hodges = qtMs + 1.75 * (hrVal - 60);

    var extremeRate = hrVal < 60 || hrVal > 100;
    var primaryFormula = extremeRate ? 'Fridericia' : 'Bazett';
    var primary = extremeRate ? fridericia : bazett;
    var limitNormal = sex === 'female' ? 460 : 450;
    var limitBorder = sex === 'female' ? 479 : 469;

    var interp;
    if (primary < 350) {
      interp = {
        tone: 'warn',
        label: isEn ? 'Short QTc (< 350 ms)' : 'QTc corto (< 350 ms)',
        desc: isEn ? 'Evaluate hypercalcemia, digoxin effect, or short QT syndrome.' : 'Evaluar hipercalcemia, efecto digitálico o síndrome de QT corto.'
      };
    } else if (primary <= limitNormal) {
      interp = {
        tone: 'ok',
        label: isEn ? 'Normal QTc' : 'QTc normal',
        desc: isEn ? 'Within expected upper limit (' + limitNormal + ' ms for ' + (sex === 'female' ? 'female' : 'male') + ').' : 'Dentro del límite superior esperado (' + limitNormal + ' ms en ' + (sex === 'female' ? 'mujer' : 'varón') + ').'
      };
    } else if (primary <= limitBorder) {
      interp = {
        tone: 'warn',
        label: isEn ? 'Borderline QTc' : 'QTc límite',
        desc: isEn ? 'Review electrolytes (K⁺, Mg²⁺, Ca²⁺) and QT-prolonging medications.' : 'Revisar electrolitos (K⁺, Mg²⁺, Ca²⁺) y fármacos que prolongan el QT.'
      };
    } else if (primary < 500) {
      interp = {
        tone: 'danger',
        label: isEn ? 'Prolonged QTc' : 'QTc prolongado',
        desc: isEn ? 'Elevated arrhythmic risk; review offending drugs and repeat ECG.' : 'Riesgo arrítmico aumentado; revisar medicación y repetir ECG.'
      };
    } else {
      interp = {
        tone: 'danger',
        label: isEn ? 'High risk QTc (≥ 500 ms)' : 'Alto riesgo de Torsades (≥ 500 ms)',
        desc: isEn ? 'Markedly prolonged QTc associated with Torsades de Pointes risk.' : 'Prolongación marcada asociada con mayor riesgo de Torsades de Pointes.'
      };
    }

    return {
      valid: true,
      qtMs: qtMs,
      hr: hrVal,
      rrMs: rrSec * 1000,
      rrSec: rrSec,
      sex: sex,
      extremeRate: extremeRate,
      primaryFormula: primaryFormula,
      primary: primary,
      bazett: bazett,
      fridericia: fridericia,
      framingham: framingham,
      hodges: hodges,
      interpretation: interp
    };
  }

  /**
   * 6. Gasto Cardíaco (GC), Índice Cardíaco (IC, Mosteller) y RVS (opcional).
   */
  function calcCardiacOutput(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var svMl = Number(input && input.svMl);
    var hr = Number(input && input.hr);
    var weightKg = input && input.weightKg !== undefined && input.weightKg !== null && input.weightKg !== '' ? Number(input.weightKg) : null;
    var heightCm = input && input.heightCm !== undefined && input.heightCm !== null && input.heightCm !== '' ? Number(input.heightCm) : null;
    var map = input && input.map !== undefined && input.map !== null && input.map !== '' ? Number(input.map) : null;
    var cvp = input && input.cvp !== undefined && input.cvp !== null && input.cvp !== '' ? Number(input.cvp) : null;

    if (!Number.isFinite(svMl) || svMl < 10 || svMl > 250) {
      return { valid: false, error: isEn ? 'Stroke volume should be between 10 and 250 mL.' : 'El volumen sistólico debe estar entre 10 y 250 mL.' };
    }
    if (!Number.isFinite(hr) || hr < 25 || hr > 240) {
      return { valid: false, error: isEn ? 'Heart rate should be between 25 and 240 bpm.' : 'La frecuencia cardíaca debe estar entre 25 y 240 lpm.' };
    }

    var coLmin = (svMl * hr) / 1000;
    var bsa = null;
    var ci = null;
    var ciInterp = null;
    if (weightKg !== null && heightCm !== null && Number.isFinite(weightKg) && weightKg > 0 && Number.isFinite(heightCm) && heightCm > 0) {
      bsa = Math.sqrt((heightCm * weightKg) / 3600);
      ci = coLmin / bsa;
      if (ci < 2.2) {
        ciInterp = { tone: 'danger', label: isEn ? 'Low output (< 2.2 L/min/m²)' : 'Bajo gasto (< 2,2 L/min/m²)' };
      } else if (ci < 2.5) {
        ciInterp = { tone: 'warn', label: isEn ? 'Borderline CI (2.2–2.5)' : 'IC límite (2,2–2,5)' };
      } else if (ci <= 4.0) {
        ciInterp = { tone: 'ok', label: isEn ? 'Normal CI (2.5–4.0)' : 'IC normal (2,5–4,0)' };
      } else {
        ciInterp = { tone: 'info', label: isEn ? 'Hyperdynamic (> 4.0)' : 'Hiperdinámico (> 4,0)' };
      }
    }

    var svr = null;
    var svrInterp = null;
    if (map !== null && cvp !== null && Number.isFinite(map) && map > 0 && Number.isFinite(cvp) && map > cvp) {
      svr = (80 * (map - cvp)) / coLmin;
      if (svr < 800) {
        svrInterp = { tone: 'warn', label: isEn ? 'Low SVR / vasodilation (< 800)' : 'RVS baja / vasodilatación (< 800)' };
      } else if (svr <= 1200) {
        svrInterp = { tone: 'ok', label: isEn ? 'Normal SVR (800–1200)' : 'RVS normal (800–1200)' };
      } else {
        svrInterp = { tone: 'warn', label: isEn ? 'High SVR / vasoconstriction (> 1200)' : 'RVS alta / vasoconstricción (> 1200)' };
      }
    }

    var coInterp = coLmin < 4.0
      ? { tone: 'danger', label: isEn ? 'Low CO (< 4.0 L/min)' : 'GC bajo (< 4,0 L/min)' }
      : coLmin <= 8.0
        ? { tone: 'ok', label: isEn ? 'Physiological CO (4–8 L/min)' : 'GC fisiológico (4–8 L/min)' }
        : { tone: 'info', label: isEn ? 'Elevated CO (> 8.0 L/min)' : 'GC elevado (> 8,0 L/min)' };

    return {
      valid: true,
      svMl: svMl,
      hr: hr,
      coLmin: coLmin,
      bsa: bsa,
      ci: ci,
      ciInterp: ciInterp,
      svr: svr,
      svrInterp: svrInterp,
      coInterp: ciInterp || coInterp
    };
  }

  function initCockcroftDom() {
    var form = document.getElementById('cg-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var ageIn = document.getElementById('cg-age');
    var wtIn = document.getElementById('cg-wt');
    var wtUnit = document.getElementById('cg-wt-unit');
    var htIn = document.getElementById('cg-ht');
    var htUnit = document.getElementById('cg-ht-unit');
    var crIn = document.getElementById('cg-cr');
    var crUnit = document.getElementById('cg-cr-unit');
    var sexBtns = document.querySelectorAll('[data-cg-sex]');
    var valueEl = document.getElementById('cg-value');
    var recEl = document.getElementById('cg-rec');
    var recReasonEl = document.getElementById('cg-rec-reason');
    var badgeEl = document.getElementById('cg-badge');
    var abwEl = document.getElementById('cg-abw');
    var ibwEl = document.getElementById('cg-ibw');
    var ajbwEl = document.getElementById('cg-ajbw');
    var formulaEl = document.getElementById('cg-formula-live');
    var errEl = document.getElementById('cg-error');
    var copyBtn = document.getElementById('cg-copy');
    var sex = 'male';
    var lastRes = null;

    function update() {
      var res = calcCockcroftGault({
        age: parseNum(ageIn.value),
        sex: sex,
        weightKg: parseNum(wtIn.value),
        weightUnit: wtUnit ? wtUnit.value : 'kg',
        heightCm: htIn && htIn.value.trim() !== '' ? parseNum(htIn.value) : null,
        heightUnit: htUnit ? htUnit.value : 'cm',
        creatinine: parseNum(crIn.value),
        crUnit: crUnit ? crUnit.value : 'mg_dl',
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valueEl) valueEl.textContent = '—';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valueEl) valueEl.textContent = fmtNum(res.primary, 1, lang);
      if (recEl) recEl.textContent = res.recommendedLabel;
      if (recReasonEl) {
        recReasonEl.textContent = res.recommendedReason + (res.heightExtrapolated ? (isEn ? ' (Devine extrapolated below 152 cm.)' : ' (Devine extrapolado bajo 152 cm.)') : '');
      }
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.tier.tone);
        badgeEl.textContent = res.tier.label;
      }
      if (abwEl) abwEl.textContent = fmtNum(res.crClActual, 1, lang) + ' mL/min (' + fmtNum(res.abw, 1, lang) + ' kg)';
      if (ibwEl) ibwEl.textContent = res.crClIdeal !== null ? fmtNum(res.crClIdeal, 1, lang) + ' mL/min (' + fmtNum(res.ibw, 1, lang) + ' kg)' : '—';
      if (ajbwEl) ajbwEl.textContent = res.crClAdjusted !== null ? fmtNum(res.crClAdjusted, 1, lang) + ' mL/min (' + fmtNum(res.ajbw, 1, lang) + ' kg)' : '—';
      if (formulaEl) {
        var usedW = res.recommendedKey === 'adjusted' ? res.ajbw : (res.recommendedKey === 'ideal' ? res.ibw : res.abw);
        formulaEl.textContent = '[(140 − ' + fmtNum(res.age, 0, lang) + ') × ' + fmtNum(usedW, 1, lang) + '] / (72 × ' + fmtNum(res.scrMgDl, 2, lang) + ')' + (res.sexFactor < 1 ? ' × 0.85' : '') + ' = ' + fmtNum(res.primary, 1, lang) + ' mL/min';
      }
    }

    function wireConv(sel, inputEl, factor, decUp, decDown, upVal) {
      if (!sel) return;
      var prev = sel.value;
      sel.addEventListener('change', function () {
        var v = parseNum(inputEl.value);
        if (v !== null && v > 0 && sel.value !== prev) {
          var next = sel.value === upVal ? v * factor : v / factor;
          inputEl.value = UTILS && UTILS.formatInputValue ? UTILS.formatInputValue(next, sel.value === upVal ? decUp : decDown) : String(Number(next.toFixed(1)));
        }
        prev = sel.value;
        update();
      });
    }
    wireConv(wtUnit, wtIn, 1 / 0.45359237, 1, 1, 'lb');
    wireConv(htUnit, htIn, 1 / 2.54, 1, 0, 'in');
    wireConv(crUnit, crIn, 88.4, 0, 2, 'umol_l');

    sexBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        sex = btn.dataset.cgSex === 'female' ? 'female' : 'male';
        sexBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        update();
      });
    });

    document.querySelectorAll('[data-cg-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ageIn.value = btn.dataset.age || '';
        if (wtUnit) wtUnit.value = 'kg';
        if (htUnit) htUnit.value = 'cm';
        if (crUnit) crUnit.value = 'mg_dl';
        wtIn.value = btn.dataset.wt || '';
        htIn.value = btn.dataset.ht || '';
        crIn.value = btn.dataset.cr || '';
        sex = btn.dataset.sex === 'female' ? 'female' : 'male';
        sexBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cgSex === sex)); });
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = 'Cockcroft-Gault: ' + fmtNum(lastRes.primary, 1, lang) + ' mL/min (' + lastRes.recommendedLabel + ') — ' + lastRes.tier.label;
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
  }

  function initFenaDom() {
    var form = document.getElementById('fena-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var pNaIn = document.getElementById('fena-pna');
    var uNaIn = document.getElementById('fena-una');
    var pCrIn = document.getElementById('fena-pcr');
    var pCrUnit = document.getElementById('fena-pcr-unit');
    var uCrIn = document.getElementById('fena-ucr');
    var uCrUnit = document.getElementById('fena-ucr-unit');
    var pUreaIn = document.getElementById('fena-purea');
    var uUreaIn = document.getElementById('fena-uurea');
    var ureaTypeSel = document.getElementById('fena-urea-type');
    var ureaUnitSel = document.getElementById('fena-urea-unit');
    var valEl = document.getElementById('fena-value');
    var badgeEl = document.getElementById('fena-badge');
    var descEl = document.getElementById('fena-desc');
    var feuEl = document.getElementById('feurea-value');
    var feuBadge = document.getElementById('feurea-badge');
    var feuDesc = document.getElementById('feurea-desc');
    var formulaEl = document.getElementById('fena-formula-live');
    var errEl = document.getElementById('fena-error');
    var copyBtn = document.getElementById('fena-copy');
    var lastRes = null;

    function update() {
      var res = calcFenaFeurea({
        pNa: parseNum(pNaIn.value),
        uNa: parseNum(uNaIn.value),
        pCr: parseNum(pCrIn.value),
        pCrUnit: pCrUnit ? pCrUnit.value : 'mg_dl',
        uCr: parseNum(uCrIn.value),
        uCrUnit: uCrUnit ? uCrUnit.value : 'mg_dl',
        pUrea: pUreaIn && pUreaIn.value.trim() !== '' ? parseNum(pUreaIn.value) : null,
        uUrea: uUreaIn && uUreaIn.value.trim() !== '' ? parseNum(uUreaIn.value) : null,
        ureaType: ureaTypeSel ? ureaTypeSel.value : 'urea',
        ureaUnit: ureaUnitSel ? ureaUnitSel.value : 'mg_dl',
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valEl) valEl.textContent = '—';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valEl) valEl.textContent = fmtNum(res.fena, 2, lang);
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.fenaInterp.tone);
        badgeEl.textContent = res.fenaInterp.label;
      }
      if (descEl) descEl.textContent = res.fenaInterp.desc;

      if (res.feurea !== null) {
        if (feuEl) feuEl.textContent = fmtNum(res.feurea, 1, lang) + ' %';
        if (feuBadge) {
          feuBadge.className = 'status-badge ' + toneBadgeClass(res.feureaInterp.tone);
          feuBadge.textContent = res.feureaInterp.label;
        }
        if (feuDesc) feuDesc.textContent = res.feureaInterp.desc;
      } else {
        if (feuEl) feuEl.textContent = '—';
        if (feuBadge) { feuBadge.className = 'status-badge'; feuBadge.textContent = isEn ? 'Optional (enter urea)' : 'Opcional (ingresar urea)'; }
        if (feuDesc) feuDesc.textContent = '';
      }

      if (formulaEl) {
        formulaEl.textContent = 'FENa = (' + fmtNum(res.uNa, 0, lang) + ' × ' + fmtNum(res.pCrMgDl, 2, lang) + ') / (' + fmtNum(res.pNa, 0, lang) + ' × ' + fmtNum(res.uCrMgDl, 1, lang) + ') × 100 = ' + fmtNum(res.fena, 2, lang) + '%';
      }
    }

    document.querySelectorAll('[data-fena-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pNaIn.value = btn.dataset.pna || '';
        uNaIn.value = btn.dataset.una || '';
        if (pCrUnit) pCrUnit.value = 'mg_dl';
        if (uCrUnit) uCrUnit.value = 'mg_dl';
        if (ureaTypeSel) ureaTypeSel.value = 'urea';
        if (ureaUnitSel) ureaUnitSel.value = 'mg_dl';
        pCrIn.value = btn.dataset.pcr || '';
        uCrIn.value = btn.dataset.ucr || '';
        pUreaIn.value = btn.dataset.purea || '';
        uUreaIn.value = btn.dataset.uurea || '';
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = 'FENa: ' + fmtNum(lastRes.fena, 2, lang) + '% (' + lastRes.fenaInterp.label + ')'
          + (lastRes.feurea !== null ? ' | FEUrea: ' + fmtNum(lastRes.feurea, 1, lang) + '% (' + lastRes.feureaInterp.label + ')' : '');
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
  }

  function initQtcDom() {
    var form = document.getElementById('qtc-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var qtIn = document.getElementById('qtc-qt');
    var hrIn = document.getElementById('qtc-hr');
    var rrIn = document.getElementById('qtc-rr');
    var hrWrap = document.getElementById('qtc-hr-wrap');
    var rrWrap = document.getElementById('qtc-rr-wrap');
    var modeBtns = document.querySelectorAll('[data-qtc-mode]');
    var sexBtns = document.querySelectorAll('[data-qtc-sex]');
    var valEl = document.getElementById('qtc-value');
    var srcEl = document.getElementById('qtc-src');
    var badgeEl = document.getElementById('qtc-badge');
    var descEl = document.getElementById('qtc-desc');
    var bazEl = document.getElementById('qtc-baz');
    var friEl = document.getElementById('qtc-fri');
    var fraEl = document.getElementById('qtc-fra');
    var hodEl = document.getElementById('qtc-hod');
    var noteEl = document.getElementById('qtc-rate-note');
    var errEl = document.getElementById('qtc-error');
    var copyBtn = document.getElementById('qtc-copy');
    var rateMode = 'hr';
    var sex = 'male';
    var lastRes = null;

    function update() {
      var res = calcQtc({
        qtMs: parseNum(qtIn.value),
        rateMode: rateMode,
        hr: parseNum(hrIn.value),
        rrMs: parseNum(rrIn.value),
        sex: sex,
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valEl) valEl.textContent = '—';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valEl) valEl.textContent = fmtNum(res.primary, 0, lang);
      if (srcEl) {
        srcEl.textContent = (isEn ? 'Primary formula: ' : 'Fórmula principal: ') + res.primaryFormula
          + ' (' + fmtNum(res.hr, 0, lang) + (isEn ? ' bpm · RR ' : ' lpm · RR ') + fmtNum(res.rrMs, 0, lang) + ' ms)';
      }
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.interpretation.tone);
        badgeEl.textContent = res.interpretation.label;
      }
      if (descEl) descEl.textContent = res.interpretation.desc;
      if (bazEl) bazEl.textContent = fmtNum(res.bazett, 0, lang) + ' ms';
      if (friEl) friEl.textContent = fmtNum(res.fridericia, 0, lang) + ' ms';
      if (fraEl) fraEl.textContent = fmtNum(res.framingham, 0, lang) + ' ms';
      if (hodEl) hodEl.textContent = fmtNum(res.hodges, 0, lang) + ' ms';
      if (noteEl) {
        noteEl.hidden = !res.extremeRate;
        noteEl.textContent = isEn
          ? 'HR is outside 60–100 bpm: Bazett overcorrects in tachycardia and undercorrects in bradycardia. Fridericia is highlighted as the preferred estimate.'
          : 'FC fuera de 60–100 lpm: Bazett sobrecorrige en taquicardia y subcorrige en bradicardia. Se destaca Fridericia como estimación preferida.';
      }
    }

    modeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        rateMode = b.dataset.qtcMode === 'rr' ? 'rr' : 'hr';
        modeBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (hrWrap) hrWrap.hidden = rateMode !== 'hr';
        if (rrWrap) rrWrap.hidden = rateMode !== 'rr';
        update();
      });
    });

    sexBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        sex = b.dataset.qtcSex === 'female' ? 'female' : 'male';
        sexBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        update();
      });
    });

    document.querySelectorAll('[data-qtc-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        rateMode = 'hr';
        modeBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.qtcMode === 'hr')); });
        if (hrWrap) hrWrap.hidden = false;
        if (rrWrap) rrWrap.hidden = true;
        qtIn.value = b.dataset.qt || '';
        hrIn.value = b.dataset.hr || '';
        sex = b.dataset.sex === 'female' ? 'female' : 'male';
        sexBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.qtcSex === sex)); });
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = 'QTc (' + lastRes.primaryFormula + '): ' + fmtNum(lastRes.primary, 0, lang) + ' ms | Bazett ' + fmtNum(lastRes.bazett, 0, lang) + ' / Fridericia ' + fmtNum(lastRes.fridericia, 0, lang) + ' ms — ' + lastRes.interpretation.label;
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    update();
  }

  function initCardiacOutputDom() {
    var form = document.getElementById('co-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var svIn = document.getElementById('co-sv');
    var hrIn = document.getElementById('co-hr');
    var wtIn = document.getElementById('co-wt');
    var htIn = document.getElementById('co-ht');
    var mapIn = document.getElementById('co-map');
    var cvpIn = document.getElementById('co-cvp');
    var valEl = document.getElementById('co-value');
    var badgeEl = document.getElementById('co-badge');
    var ciEl = document.getElementById('co-ci');
    var bsaEl = document.getElementById('co-bsa');
    var svrEl = document.getElementById('co-svr');
    var svrHintEl = document.getElementById('co-svr-hint');
    var formulaEl = document.getElementById('co-formula-live');
    var errEl = document.getElementById('co-error');
    var copyBtn = document.getElementById('co-copy');
    var lastRes = null;

    function update() {
      var res = calcCardiacOutput({
        svMl: parseNum(svIn.value),
        hr: parseNum(hrIn.value),
        weightKg: wtIn && wtIn.value.trim() !== '' ? parseNum(wtIn.value) : null,
        heightCm: htIn && htIn.value.trim() !== '' ? parseNum(htIn.value) : null,
        map: mapIn && mapIn.value.trim() !== '' ? parseNum(mapIn.value) : null,
        cvp: cvpIn && cvpIn.value.trim() !== '' ? parseNum(cvpIn.value) : null,
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valEl) valEl.textContent = '—';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valEl) valEl.textContent = fmtNum(res.coLmin, 2, lang);
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.coInterp.tone);
        badgeEl.textContent = res.coInterp.label;
      }
      if (ciEl) ciEl.textContent = res.ci !== null ? fmtNum(res.ci, 2, lang) + ' L/min/m²' : '—';
      if (bsaEl) bsaEl.textContent = res.bsa !== null ? fmtNum(res.bsa, 2, lang) + ' m²' : (isEn ? 'Enter wt & ht' : 'Ingresá peso y talla');
      if (svrEl) svrEl.textContent = res.svr !== null ? fmtNum(res.svr, 0, lang) + ' dyn·s·cm⁻⁵' : '—';
      if (svrHintEl) svrHintEl.textContent = res.svrInterp ? res.svrInterp.label : (isEn ? 'Enter MAP & CVP' : 'Ingresá PAM y PVC');
      if (formulaEl) {
        formulaEl.textContent = (isEn ? 'CO = ' : 'GC = ') + '(' + fmtNum(res.svMl, 0, lang) + ' × ' + fmtNum(res.hr, 0, lang) + ') / 1000 = ' + fmtNum(res.coLmin, 2, lang) + ' L/min';
      }
    }

    document.querySelectorAll('[data-co-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        svIn.value = b.dataset.sv || '';
        hrIn.value = b.dataset.hr || '';
        wtIn.value = b.dataset.wt || '';
        htIn.value = b.dataset.ht || '';
        mapIn.value = b.dataset.map || '';
        cvpIn.value = b.dataset.cvp || '';
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = (isEn ? 'Cardiac Output: ' : 'Gasto Cardíaco: ') + fmtNum(lastRes.coLmin, 2, lang) + ' L/min'
          + (lastRes.ci !== null ? ' | CI ' + fmtNum(lastRes.ci, 2, lang) + ' L/min/m²' : '')
          + (lastRes.svr !== null ? ' | SVR ' + fmtNum(lastRes.svr, 0, lang) + ' dyn·s·cm⁻⁵' : '');
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    update();
  }

  function initDom() {
    initMapDom();
    initEgfrDom();
    initCockcroftDom();
    initFenaDom();
    initQtcDom();
    initCardiacOutputDom();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDom);
    } else {
      initDom();
    }
  }

  return {
    calcMap: calcMap,
    calcEgfrCkdEpi2021: calcEgfrCkdEpi2021,
    calcCockcroftGault: calcCockcroftGault,
    calcFenaFeurea: calcFenaFeurea,
    calcQtc: calcQtc,
    calcCardiacOutput: calcCardiacOutput
  };
});
