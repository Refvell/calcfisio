/**
 * CalcFisio — Calculadoras de Medio Interno:
 *   - Anion Gap (Brecha Aniónica) con corrección de Figge por albúmina y Delta-Delta
 *   - Sodio Corregido por Glucemia (Katz 1973 y Hillier 1999)
 *   - Déficit de Agua Libre en hipernatremia (con ritmo seguro orientativo)
 *
 * Compatible con navegador (window.CalcFisioMedioInterno) y Node.js (UMD).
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
    root.CalcFisioMedioInterno = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (UTILS) {
  'use strict';

  var KG_PER_LB = 0.45359237;
  var TBW_FACTORS = {
    adult_male: 0.6,
    adult_female: 0.5,
    elderly_male: 0.5,
    elderly_female: 0.45,
    child: 0.6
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

  function toneBadgeClass(tone) {
    if (tone === 'ok') return 'status-badge--ok';
    if (tone === 'warn') return 'status-badge--warn';
    if (tone === 'danger') return 'status-badge--danger';
    return 'status-badge--info';
  }

  /**
   * 1. Anion Gap (Brecha Aniónica), corrección por albúmina (Figge) y Delta-Delta.
   */
  function calcAnionGap(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var na = Number(input && input.na);
    var cl = Number(input && input.cl);
    var hco3 = Number(input && input.hco3);
    var albRaw = input && input.albumin !== undefined && input.albumin !== null && input.albumin !== '' ? Number(input.albumin) : null;
    var albUnit = input && input.albuminUnit === 'g_l' ? 'g_l' : 'g_dl';

    if (!Number.isFinite(na) || !Number.isFinite(cl) || !Number.isFinite(hco3) || na <= 0 || cl < 0 || hco3 < 0) {
      return {
        valid: false,
        error: isEn ? 'Enter valid positive values for Na⁺, Cl⁻, and HCO₃⁻.' : 'Ingresá valores válidos para Na⁺, Cl⁻ y HCO₃⁻.'
      };
    }

    var ag = na - (cl + hco3);
    var albGdL = null;
    var agCorrected = null;
    if (albRaw !== null && Number.isFinite(albRaw) && albRaw > 0) {
      albGdL = albUnit === 'g_l' ? albRaw / 10 : albRaw;
      if (albGdL < 0.5 || albGdL > 8) {
        return {
          valid: false,
          error: isEn ? 'Albumin looks out of physiological range (0.5–8.0 g/dL).' : 'La albúmina está fuera del rango fisiológico habitual (0,5–8,0 g/dL).'
        };
      }
      agCorrected = ag + 2.5 * (4.0 - albGdL);
    }

    var agEffective = agCorrected !== null ? agCorrected : ag;
    var interpretation;
    if (agEffective < 3) {
      interpretation = {
        tone: 'info',
        label: isEn ? 'Very low Anion Gap (< 3 mEq/L)' : 'Anion Gap muy bajo (< 3 mEq/L)',
        desc: isEn
          ? 'Consider unmeasured cations (paraproteinemia, hypercalcemia, hypermagnesemia), severe hypoalbuminemia, or lab error.'
          : 'Considerar cationes no medidos (paraproteinemia, hipercalcemia, hipermagnesemia), hipoalbuminemia severa o error de laboratorio.'
      };
    } else if (agEffective <= 12) {
      interpretation = {
        tone: 'ok',
        label: isEn ? 'Normal Anion Gap (3–12 mEq/L)' : 'Anion Gap normal (3–12 mEq/L)',
        desc: isEn
          ? 'If metabolic acidosis is present (low HCO₃⁻), evaluate non-AG (hyperchloremic) causes such as diarrhea or RTA.'
          : 'Si existe acidosis metabólica (HCO₃⁻ bajo), pensar en causas hiperclorémicas (AG normal) como diarrea o ATR.'
      };
    } else if (agEffective < 20) {
      interpretation = {
        tone: 'warn',
        label: isEn ? 'Elevated Anion Gap (HAGMA)' : 'Anion Gap elevado (acidosis AG alto)',
        desc: isEn
          ? 'Suggests unmeasured anions (lactate, ketoacids, renal failure, toxic alcohols, salicylates).'
          : 'Sugiere acumulación de aniones no medidos (lactato, cetoácidos, falla renal, salicilatos o alcoholes tóxicos).'
      };
    } else {
      interpretation = {
        tone: 'danger',
        label: isEn ? 'Markedly elevated AG (≥ 20 mEq/L)' : 'Anion Gap marcadamente elevado (≥ 20 mEq/L)',
        desc: isEn
          ? 'Strongly indicates high anion gap metabolic acidosis (HAGMA). Review lactate, ketones, renal function, and osmolar gap.'
          : 'Alta probabilidad de acidosis metabólica con brecha aniónica elevada. Evaluar lactato, cetonas, función renal y gap osmolar.'
      };
    }

    var delta = null;
    if (agEffective > 12) {
      var deltaAg = agEffective - 12;
      var deltaHco3 = 24 - hco3;
      var estPrevHco3 = hco3 + deltaAg;
      if (deltaHco3 > 0) {
        var deltaRatio = deltaAg / deltaHco3;
        var dLabel;
        var dTone;
        if (deltaRatio < 0.4) {
          dTone = 'warn';
          dLabel = isEn ? 'Predominant non-AG (hyperchloremic) acidosis' : 'Acidosis hiperclorémica pura / no-AG dominante';
        } else if (deltaRatio < 0.8) {
          dTone = 'warn';
          dLabel = isEn ? 'Mixed HAGMA + hyperchloremic acidosis' : 'Acidosis mixta (AG elevado + hiperclorémica)';
        } else if (deltaRatio <= 2.0) {
          dTone = 'info';
          dLabel = isEn ? 'Pure high anion gap metabolic acidosis' : 'Acidosis metabólica con AG elevado pura';
        } else {
          dTone = 'warn';
          dLabel = isEn ? 'HAGMA + concomitant metabolic alkalosis (or chronic resp. acidosis)' : 'AG elevado + alcalosis metabólica concomitante (o acidosis resp. crónica)';
        }
        delta = {
          deltaAg: deltaAg,
          deltaHco3: deltaHco3,
          deltaRatio: deltaRatio,
          estPrevHco3: estPrevHco3,
          tone: dTone,
          label: dLabel
        };
      } else {
        delta = {
          deltaAg: deltaAg,
          deltaHco3: deltaHco3,
          deltaRatio: null,
          estPrevHco3: estPrevHco3,
          tone: 'warn',
          label: isEn ? 'HAGMA + concomitant metabolic alkalosis (HCO₃⁻ ≥ 24)' : 'AG elevado + alcalosis metabólica concomitante (HCO₃⁻ ≥ 24)'
        };
      }
    }

    return {
      valid: true,
      na: na,
      cl: cl,
      hco3: hco3,
      albuminGdL: albGdL,
      ag: ag,
      agCorrected: agCorrected,
      agEffective: agEffective,
      interpretation: interpretation,
      delta: delta
    };
  }

  /**
   * 2. Sodio Corregido por Glucemia (Katz 1973 y Hillier 1999).
   */
  function calcCorrectedSodium(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var na = Number(input && input.na);
    var glucose = Number(input && input.glucose);
    var glucoseUnit = input && input.glucoseUnit === 'mmol_l' ? 'mmol_l' : 'mg_dl';

    if (!Number.isFinite(na) || na <= 0 || !Number.isFinite(glucose) || glucose < 0) {
      return {
        valid: false,
        error: isEn ? 'Enter valid values for serum sodium and glucose.' : 'Ingresá valores válidos de sodio y glucemia.'
      };
    }

    var glucoseMgDl = glucoseUnit === 'mmol_l' ? glucose * 18 : glucose;
    var glucoseMmolL = glucoseMgDl / 18;
    var excess = Math.max(0, glucoseMgDl - 100);
    var naKatz = na + 1.6 * (excess / 100);
    var naHillier = na + 2.4 * (excess / 100);
    var useHillier = glucoseMgDl > 400;
    var primary = useHillier ? naHillier : naKatz;

    var interp;
    if (primary < 125) {
      interp = {
        tone: 'danger',
        label: isEn ? 'Severe true hyponatremia (< 125 mEq/L)' : 'Hiponatremia verdadera severa (< 125 mEq/L)',
        desc: isEn
          ? 'Even after correcting for hyperglycemia, effective sodium remains markedly low.'
          : 'Incluso tras corregir por glucemia, el sodio real permanece muy bajo.'
      };
    } else if (primary < 135) {
      interp = {
        tone: 'info',
        label: isEn ? 'True hyponatremia (125–134 mEq/L)' : 'Hiponatremia verdadera (125–134 mEq/L)',
        desc: isEn
          ? 'Persists below 135 mEq/L after adjusting for osmotic water shift from glucose.'
          : 'Se mantiene por debajo de 135 mEq/L tras descontar el desplazamiento osmótico de agua.'
      };
    } else if (primary <= 145) {
      interp = {
        tone: 'ok',
        label: glucoseMgDl > 100 && na < 135
          ? (isEn ? 'Normal corrected Na⁺ (translocational)' : 'Normonatremia corregida (translocacional)')
          : (isEn ? 'Normal corrected Na⁺ (135–145 mEq/L)' : 'Normonatremia corregida (135–145 mEq/L)'),
        desc: glucoseMgDl > 100 && na < 135
          ? (isEn
              ? 'Measured hyponatremia is explained by osmotic water shift induced by hyperglycemia.'
              : 'La hiponatremia medida se explica por el desplazamiento osmótico de agua por hiperglucemia.')
          : (isEn
              ? 'Corrected serum sodium lies within the physiological range.'
              : 'La natremia corregida se encuentra dentro del rango fisiológico.')
      };
    } else if (primary <= 155) {
      interp = {
        tone: 'warn',
        label: isEn ? 'Occult / true hypernatremia (> 145 mEq/L)' : 'Hipernatremia oculta / verdadera (> 145 mEq/L)',
        desc: isEn
          ? 'Suggests significant free water deficit masked by hyperglycemia.'
          : 'Sugiere déficit importante de agua libre enmascarado por la hiperglucemia.'
      };
    } else {
      interp = {
        tone: 'danger',
        label: isEn ? 'Marked hypernatremia (> 155 mEq/L)' : 'Hipernatremia marcada (> 155 mEq/L)',
        desc: isEn
          ? 'Evaluate free water deficit and hyperosmolar state closely.'
          : 'Evaluar déficit de agua libre y estado hiperosmolar de forma estrecha.'
      };
    }

    return {
      valid: true,
      na: na,
      glucoseMgDl: glucoseMgDl,
      glucoseMmolL: glucoseMmolL,
      excessMgDl: excess,
      naKatz: naKatz,
      naHillier: naHillier,
      primary: primary,
      primaryFormula: useHillier ? 'Hillier (2.4)' : 'Katz (1.6)',
      interpretation: interp
    };
  }

  /**
   * 3. Déficit de Agua Libre (ACT × (Na/Na_obj − 1)) en hipernatremia.
   */
  function calcFreeWaterDeficit(input) {
    var lang = getLang(input && input.lang);
    var isEn = lang === 'en';
    var na = Number(input && input.na);
    var rawWeight = Number(input && input.weightKg);
    var weightUnit = input && input.weightUnit === 'lb' ? 'lb' : 'kg';
    var profile = input && TBW_FACTORS[input.profile] ? input.profile : 'adult_male';
    var targetNa = input && input.targetNa !== undefined && input.targetNa !== null && input.targetNa !== ''
      ? Number(input.targetNa)
      : 140;

    if (!Number.isFinite(na) || na <= 0 || !Number.isFinite(rawWeight) || rawWeight <= 0) {
      return {
        valid: false,
        error: isEn ? 'Enter valid serum sodium and body weight values.' : 'Ingresá valores válidos de sodio sérico y peso corporal.'
      };
    }
    if (!Number.isFinite(targetNa) || targetNa < 130 || targetNa > 150) {
      return {
        valid: false,
        error: isEn ? 'Target sodium should be between 130 and 150 mEq/L.' : 'El sodio objetivo debe estar entre 130 y 150 mEq/L.'
      };
    }

    var weightKg = weightUnit === 'lb' ? rawWeight * KG_PER_LB : rawWeight;
    var factor = TBW_FACTORS[profile];
    var tbwL = weightKg * factor;

    if (na <= targetNa) {
      return {
        valid: true,
        noDeficit: true,
        na: na,
        targetNa: targetNa,
        weightKg: weightKg,
        factor: factor,
        tbwL: tbwL,
        deficitL: 0,
        deficitMl: 0,
        minHours: 0,
        hourlyMl: 0,
        interpretation: {
          tone: 'info',
          label: isEn ? 'No free water deficit' : 'Sin déficit de agua libre',
          desc: isEn
            ? 'Measured Na⁺ is already at or below the selected target.'
            : 'El sodio medido ya es igual o inferior al objetivo seleccionado.'
        }
      };
    }

    var deficitL = tbwL * ((na / targetNa) - 1);
    var deficitMl = deficitL * 1000;
    var drop = na - targetNa;
    var minHours = (drop / 10) * 24;
    var hourlyMl = deficitMl / minHours;

    var interp = na > 155
      ? {
          tone: 'danger',
          label: isEn ? 'Severe hypernatremia (> 155 mEq/L)' : 'Hipernatremia severa (> 155 mEq/L)',
          desc: isEn
            ? 'Avoid rapid correction in chronic hypernatremia (usual ceiling ≤ 10 mEq/L per 24 h).'
            : 'Evitar correcciones rápidas en hipernatremia crónica (límite habitual ≤ 10 mEq/L en 24 h).'
        }
      : {
          tone: 'warn',
          label: isEn ? 'Free water deficit present' : 'Déficit de agua libre presente',
          desc: isEn
            ? 'Estimate reflects current deficit only; ongoing renal/insensible losses are additional.'
            : 'Esta estimación refleja solo el déficit actual; no incluye pérdidas urinarias ni insensibles continuas.'
        };

    return {
      valid: true,
      noDeficit: false,
      na: na,
      targetNa: targetNa,
      weightKg: weightKg,
      profile: profile,
      factor: factor,
      tbwL: tbwL,
      deficitL: deficitL,
      deficitMl: deficitMl,
      drop: drop,
      minHours: minHours,
      hourlyMl: hourlyMl,
      interpretation: interp
    };
  }

  function initAnionGapDom() {
    var form = document.getElementById('ag-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var naIn = document.getElementById('ag-na');
    var clIn = document.getElementById('ag-cl');
    var hco3In = document.getElementById('ag-hco3');
    var albIn = document.getElementById('ag-alb');
    var albUnitSel = document.getElementById('ag-alb-unit');
    var valueEl = document.getElementById('ag-value');
    var labelEl = document.getElementById('ag-main-label');
    var badgeEl = document.getElementById('ag-badge');
    var descEl = document.getElementById('ag-desc');
    var rawEl = document.getElementById('ag-raw');
    var corrEl = document.getElementById('ag-corr');
    var deltaWrap = document.getElementById('ag-delta-wrap');
    var deltaRatioEl = document.getElementById('ag-delta-ratio');
    var deltaPrevEl = document.getElementById('ag-delta-prev');
    var deltaBadgeEl = document.getElementById('ag-delta-badge');
    var formulaEl = document.getElementById('ag-formula-live');
    var errEl = document.getElementById('ag-error');
    var copyBtn = document.getElementById('ag-copy');
    var lastRes = null;

    function update() {
      var res = calcAnionGap({
        na: parseNum(naIn.value),
        cl: parseNum(clIn.value),
        hco3: parseNum(hco3In.value),
        albumin: albIn && albIn.value.trim() !== '' ? parseNum(albIn.value) : null,
        albuminUnit: albUnitSel ? albUnitSel.value : 'g_dl',
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valueEl) valueEl.textContent = '—';
        if (deltaWrap) deltaWrap.hidden = true;
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valueEl) valueEl.textContent = fmtNum(res.agEffective, 1, lang);
      if (labelEl) {
        labelEl.textContent = res.agCorrected !== null
          ? (isEn ? 'Corrected Anion Gap (Figge)' : 'Anion Gap corregido (Figge)')
          : (isEn ? 'Anion Gap (uncorrected)' : 'Anion Gap (sin corregir)');
      }
      if (rawEl) rawEl.textContent = fmtNum(res.ag, 1, lang) + ' mEq/L';
      if (corrEl) corrEl.textContent = res.agCorrected !== null ? fmtNum(res.agCorrected, 1, lang) + ' mEq/L' : (isEn ? 'Enter albumin' : 'Ingresá albúmina');
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.interpretation.tone);
        badgeEl.textContent = res.interpretation.label;
      }
      if (descEl) descEl.textContent = res.interpretation.desc;

      if (deltaWrap) {
        deltaWrap.hidden = !res.delta;
        if (res.delta) {
          if (deltaRatioEl) {
            deltaRatioEl.textContent = res.delta.deltaRatio !== null
              ? fmtNum(res.delta.deltaRatio, 2, lang)
              : '— (ΔHCO₃⁻ ≤ 0)';
          }
          if (deltaPrevEl) deltaPrevEl.textContent = fmtNum(res.delta.estPrevHco3, 1, lang) + ' mEq/L';
          if (deltaBadgeEl) {
            deltaBadgeEl.className = 'status-badge ' + toneBadgeClass(res.delta.tone);
            deltaBadgeEl.textContent = res.delta.label;
          }
        }
      }

      if (formulaEl) {
        var f = 'AG = ' + fmtNum(res.na, 0, lang) + ' − (' + fmtNum(res.cl, 0, lang) + ' + ' + fmtNum(res.hco3, 1, lang) + ') = ' + fmtNum(res.ag, 1, lang) + ' mEq/L';
        if (res.agCorrected !== null) {
          f += ' | AGcorr = ' + fmtNum(res.ag, 1, lang) + ' + 2.5 × (4.0 − ' + fmtNum(res.albuminGdL, 1, lang) + ') = ' + fmtNum(res.agCorrected, 1, lang) + ' mEq/L';
        }
        formulaEl.textContent = f;
      }
    }

    if (albUnitSel) {
      var prevU = albUnitSel.value;
      albUnitSel.addEventListener('change', function () {
        var v = parseNum(albIn.value);
        if (v !== null && v > 0 && albUnitSel.value !== prevU) {
          albIn.value = fmtInput(albUnitSel.value === 'g_l' ? v * 10 : v / 10, albUnitSel.value === 'g_l' ? 0 : 1);
        }
        prevU = albUnitSel.value;
        update();
      });
    }

    document.querySelectorAll('[data-ag-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        naIn.value = btn.dataset.na || '';
        clIn.value = btn.dataset.cl || '';
        hco3In.value = btn.dataset.hco3 || '';
        if (albUnitSel) { albUnitSel.value = 'g_dl'; prevU = 'g_dl'; }
        albIn.value = btn.dataset.alb || '';
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = 'CalcFisio — Anion Gap: ' + fmtNum(lastRes.ag, 1, lang) + ' mEq/L'
          + (lastRes.agCorrected !== null ? ' | ' + (isEn ? 'Corrected: ' : 'Corregido: ') + fmtNum(lastRes.agCorrected, 1, lang) + ' mEq/L' : '')
          + ' — ' + lastRes.interpretation.label
          + (lastRes.delta ? ' | ' + lastRes.delta.label : '');
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
  }

  function initCorrectedNaDom() {
    var form = document.getElementById('nacorr-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var naIn = document.getElementById('nacorr-na');
    var gluIn = document.getElementById('nacorr-glu');
    var gluUnit = document.getElementById('nacorr-glu-unit');
    var valueEl = document.getElementById('nacorr-value');
    var srcEl = document.getElementById('nacorr-src');
    var badgeEl = document.getElementById('nacorr-badge');
    var descEl = document.getElementById('nacorr-desc');
    var katzEl = document.getElementById('nacorr-katz');
    var hillierEl = document.getElementById('nacorr-hillier');
    var gluConvEl = document.getElementById('nacorr-glu-conv');
    var formulaEl = document.getElementById('nacorr-formula-live');
    var errEl = document.getElementById('nacorr-error');
    var copyBtn = document.getElementById('nacorr-copy');
    var lastRes = null;

    function update() {
      var res = calcCorrectedSodium({
        na: parseNum(naIn.value),
        glucose: parseNum(gluIn.value),
        glucoseUnit: gluUnit ? gluUnit.value : 'mg_dl',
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
      if (srcEl) {
        srcEl.textContent = (isEn ? 'Recommended formula: ' : 'Fórmula recomendada: ') + res.primaryFormula
          + (res.glucoseMgDl > 400
            ? (isEn ? ' (glucose > 400 mg/dL)' : ' (glucemia > 400 mg/dL)')
            : (isEn ? ' (glucose ≤ 400 mg/dL)' : ' (glucemia ≤ 400 mg/dL)'));
      }
      if (katzEl) katzEl.textContent = fmtNum(res.naKatz, 1, lang) + ' mEq/L';
      if (hillierEl) hillierEl.textContent = fmtNum(res.naHillier, 1, lang) + ' mEq/L';
      if (gluConvEl) {
        gluConvEl.textContent = gluUnit && gluUnit.value === 'mmol_l'
          ? fmtNum(res.glucoseMgDl, 0, lang) + ' mg/dL'
          : fmtNum(res.glucoseMmolL, 1, lang) + ' mmol/L';
      }
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.interpretation.tone);
        badgeEl.textContent = res.interpretation.label;
      }
      if (descEl) descEl.textContent = res.interpretation.desc;
      if (formulaEl) {
        formulaEl.textContent = 'Katz: ' + fmtNum(res.na, 1, lang) + ' + 1.6 × (' + fmtNum(res.excessMgDl, 0, lang) + '/100) = ' + fmtNum(res.naKatz, 1, lang)
          + ' | Hillier: ' + fmtNum(res.na, 1, lang) + ' + 2.4 × (' + fmtNum(res.excessMgDl, 0, lang) + '/100) = ' + fmtNum(res.naHillier, 1, lang);
      }
    }

    if (gluUnit) {
      var prevU = gluUnit.value;
      gluUnit.addEventListener('change', function () {
        var v = parseNum(gluIn.value);
        if (v !== null && v > 0 && gluUnit.value !== prevU) {
          gluIn.value = fmtInput(gluUnit.value === 'mmol_l' ? v / 18 : v * 18, gluUnit.value === 'mmol_l' ? 1 : 0);
        }
        prevU = gluUnit.value;
        update();
      });
    }

    document.querySelectorAll('[data-nacorr-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        naIn.value = btn.dataset.na || '';
        if (gluUnit) { gluUnit.value = 'mg_dl'; prevU = 'mg_dl'; }
        gluIn.value = btn.dataset.glu || '';
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = (isEn ? 'Corrected Na⁺: ' : 'Na⁺ corregido: ') + fmtNum(lastRes.primary, 1, lang) + ' mEq/L (' + lastRes.primaryFormula + ') — Katz ' + fmtNum(lastRes.naKatz, 1, lang) + ' / Hillier ' + fmtNum(lastRes.naHillier, 1, lang);
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
  }

  function initFreeWaterDom() {
    var form = document.getElementById('fwd-form');
    if (!form) return;
    var lang = getLang();
    var isEn = lang === 'en';
    var naIn = document.getElementById('fwd-na');
    var targetIn = document.getElementById('fwd-target');
    var wtIn = document.getElementById('fwd-weight');
    var wtUnit = document.getElementById('fwd-weight-unit');
    var profSel = document.getElementById('fwd-profile');
    var valueEl = document.getElementById('fwd-value');
    var mlEl = document.getElementById('fwd-ml');
    var tbwEl = document.getElementById('fwd-tbw');
    var rateEl = document.getElementById('fwd-rate');
    var hoursEl = document.getElementById('fwd-hours');
    var badgeEl = document.getElementById('fwd-badge');
    var descEl = document.getElementById('fwd-desc');
    var formulaEl = document.getElementById('fwd-formula-live');
    var errEl = document.getElementById('fwd-error');
    var copyBtn = document.getElementById('fwd-copy');
    var lastRes = null;

    function update() {
      var res = calcFreeWaterDeficit({
        na: parseNum(naIn.value),
        targetNa: parseNum(targetIn.value),
        weightKg: parseNum(wtIn.value),
        weightUnit: wtUnit ? wtUnit.value : 'kg',
        profile: profSel ? profSel.value : 'adult_male',
        lang: lang
      });
      lastRes = res;
      if (!res.valid) {
        if (errEl) { errEl.hidden = false; errEl.textContent = res.error; }
        if (valueEl) valueEl.textContent = '—';
        return;
      }
      if (errEl) errEl.hidden = true;
      if (valueEl) valueEl.textContent = fmtNum(res.deficitL, 2, lang);
      if (mlEl) mlEl.textContent = fmtNum(res.deficitMl, 0, lang) + ' mL';
      if (tbwEl) tbwEl.textContent = fmtNum(res.tbwL, 1, lang) + ' L (' + fmtNum(res.factor, 2, lang) + ')';
      if (rateEl) rateEl.textContent = res.noDeficit ? '—' : fmtNum(res.hourlyMl, 0, lang) + ' mL/h';
      if (hoursEl) hoursEl.textContent = res.noDeficit ? '—' : fmtNum(res.minHours, 0, lang) + ' h';
      if (badgeEl) {
        badgeEl.className = 'status-badge ' + toneBadgeClass(res.interpretation.tone);
        badgeEl.textContent = res.interpretation.label;
      }
      if (descEl) descEl.textContent = res.interpretation.desc;
      if (formulaEl) {
        formulaEl.textContent = (isEn ? 'FWD = ' : 'DAL = ') + fmtNum(res.tbwL, 1, lang) + ' × ((' + fmtNum(res.na, 0, lang) + ' / ' + fmtNum(res.targetNa, 0, lang) + ') − 1) = ' + fmtNum(res.deficitL, 2, lang) + ' L';
      }
    }

    if (wtUnit) {
      var prevU = wtUnit.value;
      wtUnit.addEventListener('change', function () {
        var v = parseNum(wtIn.value);
        if (v !== null && v > 0 && wtUnit.value !== prevU) {
          wtIn.value = fmtInput(wtUnit.value === 'lb' ? v / KG_PER_LB : v * KG_PER_LB, 1);
        }
        prevU = wtUnit.value;
        update();
      });
    }

    document.querySelectorAll('[data-fwd-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        naIn.value = btn.dataset.na || '';
        targetIn.value = btn.dataset.target || '140';
        if (wtUnit) { wtUnit.value = 'kg'; prevU = 'kg'; }
        wtIn.value = btn.dataset.wt || '';
        if (profSel) profSel.value = btn.dataset.profile || 'adult_male';
        update();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastRes || !lastRes.valid) return;
        var text = (isEn ? 'Free Water Deficit: ' : 'Déficit de Agua Libre: ') + fmtNum(lastRes.deficitL, 2, lang) + ' L (' + fmtNum(lastRes.deficitMl, 0, lang) + ' mL) | TBW ' + fmtNum(lastRes.tbwL, 1, lang) + ' L';
        if (UTILS && UTILS.copyToClipboard) UTILS.copyToClipboard(text, copyBtn);
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
  }

  function initDom() {
    initAnionGapDom();
    initCorrectedNaDom();
    initFreeWaterDom();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDom);
    } else {
      initDom();
    }
  }

  return {
    TBW_FACTORS: TBW_FACTORS,
    calcAnionGap: calcAnionGap,
    calcCorrectedSodium: calcCorrectedSodium,
    calcFreeWaterDeficit: calcFreeWaterDeficit
  };
});
