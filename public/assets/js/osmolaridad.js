/**
 * CalcFisio — Calculadora de Osmolaridad Plasmática (Total y Efectiva / Tonicidad)
 * Funciones puras reutilizables en navegador y en pruebas Node.js.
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
    root.CalcFisioOsmolaridad = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (utils) {
  'use strict';

  var GLUCOSE_MGDL_PER_MMOL = 18;
  var UREA_MGDL_PER_MMOL = 6;
  var BUN_MGDL_PER_MMOL = 2.8;
  var UREA_PER_BUN = UREA_MGDL_PER_MMOL / BUN_MGDL_PER_MMOL; // ≈ 2.142857

  var GAUGE_MIN = 240;
  var GAUGE_MAX = 330;

  var PRESETS = {
    normal: {
      sodium: 140,
      sodiumUnit: 'mEq/L',
      glucose: 90,
      glucoseUnit: 'mg/dL',
      nitrogenType: 'urea',
      nitrogenValue: 30,
      nitrogenUnit: 'mg/dL'
    },
    hiperglucemia: {
      sodium: 134,
      sodiumUnit: 'mEq/L',
      glucose: 630,
      glucoseUnit: 'mg/dL',
      nitrogenType: 'urea',
      nitrogenValue: 48,
      nitrogenUnit: 'mg/dL'
    },
    hiponatremia: {
      sodium: 122,
      sodiumUnit: 'mEq/L',
      glucose: 90,
      glucoseUnit: 'mg/dL',
      nitrogenType: 'urea',
      nitrogenValue: 24,
      nitrogenUnit: 'mg/dL'
    },
    uremia: {
      sodium: 140,
      sodiumUnit: 'mEq/L',
      glucose: 90,
      glucoseUnit: 'mg/dL',
      nitrogenType: 'urea',
      nitrogenValue: 180,
      nitrogenUnit: 'mg/dL'
    }
  };

  function isEn(lang) {
    if (lang === 'en') return true;
    if (lang === 'es') return false;
    return utils && typeof utils.getLang === 'function' ? utils.getLang() === 'en' : false;
  }

  function classifyTotal(value, lang) {
    var en = isEn(lang);
    if (value === null || !Number.isFinite(value)) {
      return { status: 'neutral', label: en ? 'Incomplete data' : 'Sin datos completos' };
    }
    if (value < 250) return { status: 'critical', label: en ? 'Severe hypoosmolarity' : 'Hipoosmolaridad severa' };
    if (value < 275) return { status: 'low', label: en ? 'Hypoosmolar' : 'Hipoosmolar' };
    if (value <= 295) return { status: 'normal', label: 'Normal' };
    if (value <= 320) return { status: 'high', label: en ? 'Hyperosmolar' : 'Hiperosmolar' };
    return { status: 'critical', label: en ? 'Severe hyperosmolarity' : 'Hiperosmolaridad severa' };
  }

  function classifyEffective(value, lang) {
    var en = isEn(lang);
    if (value === null || !Number.isFinite(value)) {
      return { status: 'neutral', label: en ? 'Insufficient data' : 'Sin datos suficientes' };
    }
    if (value < 250) return { status: 'critical', label: en ? 'Severe hypotonicity' : 'Hipotonicidad severa' };
    if (value < 275) return { status: 'low', label: en ? 'Hypotonic' : 'Hipotónica' };
    if (value <= 290) return { status: 'normal', label: en ? 'Isotonic / Normal' : 'Isotónica / Normal' };
    if (value <= 320) return { status: 'high', label: en ? 'Hypertonic' : 'Hipertónica' };
    return { status: 'critical', label: en ? 'Severe hypertonicity' : 'Hipertonicidad severa' };
  }

  function getGaugePercent(value) {
    if (value === null || !Number.isFinite(value)) return null;
    var pct = ((value - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 100;
    return Math.max(0, Math.min(100, pct));
  }

  /**
   * Calcula osmolaridad total, osmolaridad efectiva (tonicidad), desglose e interpretación.
   */
  function computeOsmolarity(params, lang) {
    var en = isEn(lang || params.lang);
    var activeLang = en ? 'en' : 'es';
    var sodium = params.sodium;
    var glucose = params.glucose;
    var glucoseUnit = params.glucoseUnit === 'mmol/L' ? 'mmol/L' : 'mg/dL';
    var nitrogenType = params.nitrogenType === 'bun' ? 'bun' : 'urea';
    var nitrogenValue = params.nitrogenValue;
    var nitrogenUnit = params.nitrogenUnit === 'mmol/L' ? 'mmol/L' : 'mg/dL';

    var errors = { sodium: null, glucose: null, nitrogen: null };
    var warnings = { sodium: null, glucose: null, nitrogen: null };

    // Validación de Sodio
    var naTerm = null;
    if (sodium !== null && Number.isFinite(sodium)) {
      if (sodium < 0) {
        errors.sodium = en ? 'Sodium cannot be negative.' : 'El sodio no puede ser un valor negativo.';
      } else {
        naTerm = 2 * sodium;
        if (sodium < 90 || sodium > 200) {
          warnings.sodium = en
            ? 'Extreme unusual value (typical physiological range: 135–145 mEq/L). Check the unit or number entered.'
            : 'Valor extremo poco habitual (rango fisiológico habitual: 135–145 mEq/L). Verificá la unidad o el número cargado.';
        }
      }
    }

    // Validación de Glucosa
    var gluTerm = null;
    if (glucose !== null && Number.isFinite(glucose)) {
      if (glucose < 0) {
        errors.glucose = en ? 'Glucose cannot be negative.' : 'La glucosa no puede ser un valor negativo.';
      } else {
        gluTerm = glucoseUnit === 'mmol/L' ? glucose : glucose / GLUCOSE_MGDL_PER_MMOL;
        var gluMgdl = glucoseUnit === 'mmol/L' ? glucose * GLUCOSE_MGDL_PER_MMOL : glucose;
        if (gluMgdl > 2000) {
          warnings.glucose = en
            ? 'Very high value (> 2000 mg/dL). Check whether the selected unit is correct.'
            : 'Valor muy elevado (> 2000 mg/dL). Comprobá si la unidad seleccionada es la correcta.';
        }
      }
    }

    // Validación de Urea o BUN (opcional para tonicidad, requerido para osmolaridad total)
    var nitrogenTerm = null;
    if (nitrogenValue !== null && Number.isFinite(nitrogenValue)) {
      if (nitrogenValue < 0) {
        errors.nitrogen = en
          ? (nitrogenType === 'bun' ? 'BUN' : 'Urea') + ' cannot be negative.'
          : (nitrogenType === 'bun' ? 'El BUN' : 'La urea') + ' no puede ser un valor negativo.';
      } else {
        if (nitrogenUnit === 'mmol/L') {
          nitrogenTerm = nitrogenValue;
        } else {
          nitrogenTerm = nitrogenType === 'bun'
            ? nitrogenValue / BUN_MGDL_PER_MMOL
            : nitrogenValue / UREA_MGDL_PER_MMOL;
        }
        var ureaMgdlEquiv = nitrogenTerm * UREA_MGDL_PER_MMOL;
        if (ureaMgdlEquiv > 600) {
          warnings.nitrogen = en
            ? 'Very high value (equivalent to > 600 mg/dL of urea). Review the value or unit.'
            : 'Valor muy elevado (equivalente a > 600 mg/dL de urea). Revisá el valor o la unidad.';
        }
      }
    }

    var effective = (naTerm !== null && gluTerm !== null) ? (naTerm + gluTerm) : null;
    var total = (effective !== null && nitrogenTerm !== null) ? (effective + nitrogenTerm) : null;

    var totalClass = classifyTotal(total, activeLang);
    var effectiveClass = classifyEffective(effective, activeLang);

    // Nota clínica didáctica
    var note = null;
    if (total !== null && effective !== null && total > 295 && effective <= 290 && nitrogenTerm > 10) {
      note = {
        variant: 'warning',
        text: en
          ? 'Elevated total osmolarity driven by urea (ineffective osmole): although total exceeds 295 mOsm/L, effective osmolarity remains isotonic (≤ 290 mOsm/L). Because urea freely crosses cell membranes, it does not cause net water shifts or true hypertonicity.'
          : 'Osmolaridad total elevada por urea (osmol inefectivo): aunque el total supera 295 mOsm/L, la osmolaridad efectiva sigue dentro del rango isotónico (≤ 290 mOsm/L). Como la urea atraviesa libremente la membrana celular, no genera desplazamiento neto de agua ni hipertonicidad real.'
      };
    } else if (effective !== null && total === null) {
      note = {
        variant: 'info',
        text: en
          ? 'Enter Urea or BUN to complete total osmolarity. Effective osmolarity (tonicity) is already calculated because it does not depend on urea.'
          : 'Ingresá Urea o BUN para completar la osmolaridad total. La osmolaridad efectiva (tonicidad) ya está calculada porque no depende de la urea.'
      };
    } else if (total !== null && effective !== null) {
      if (total > 320 || effective > 320) {
        note = {
          variant: 'warning',
          text: en
            ? 'Values consistent with severe hyperosmolarity/hypertonicity (e.g., severe dehydration or hyperosmolar hyperglycemic state). Requires immediate clinical correlation.'
            : 'Valores compatibles con un estado hiperosmolar/hipertónico severo (por ejemplo, deshidratación grave o estado hiperosmolar hiperglucémico). Requiere correlación clínica inmediata.'
        };
      } else if (total < 250 || effective < 250) {
        note = {
          variant: 'warning',
          text: en
            ? 'Values consistent with severe hypoosmolarity/hypotonicity, carrying risk of cellular edema and neurologic symptoms. Always correlate with the clinical context.'
            : 'Valores compatibles con hipoosmolaridad/hipotonicidad severa, con riesgo de edema celular y síntomas neurológicos. Siempre contrastar con la clínica del paciente.'
        };
      } else if (effective > 290) {
        note = {
          variant: 'info',
          text: en
            ? 'Effective osmolarity is elevated (hypertonic plasma), promoting water movement from the intracellular space into the extracellular space.'
            : 'La osmolaridad efectiva está elevada (plasma hipertónico), lo que favorece la salida de agua desde el interior celular hacia el espacio extracelular.'
        };
      } else if (effective < 275) {
        note = {
          variant: 'info',
          text: en
            ? 'Effective osmolarity is decreased (hypotonic plasma), tending to shift water into cells.'
            : 'La osmolaridad efectiva está disminuida (plasma hipotónico), lo que tiende a desplazar agua hacia el interior de las células.'
        };
      } else if (total >= 275 && total <= 295) {
        note = {
          variant: 'info',
          text: en
            ? 'Both total osmolarity (275–295 mOsm/L) and effective osmolarity (275–290 mOsm/L) are within typical physiological reference ranges.'
            : 'Tanto la osmolaridad total (275–295 mOsm/L) como la efectiva (275–290 mOsm/L) se encuentran dentro de los valores de referencia fisiológicos habituales.'
        };
      }
    }

    return {
      naTerm: naTerm,
      gluTerm: gluTerm,
      nitrogenTerm: nitrogenTerm,
      effective: effective,
      total: total,
      totalClass: totalClass,
      effectiveClass: effectiveClass,
      gaugePercent: getGaugePercent(total !== null ? total : effective),
      errors: errors,
      warnings: warnings,
      note: note
    };
  }

  function convertGlucoseValue(value, fromUnit, toUnit) {
    if (value === null || !Number.isFinite(value) || fromUnit === toUnit) return value;
    return toUnit === 'mmol/L'
      ? value / GLUCOSE_MGDL_PER_MMOL
      : value * GLUCOSE_MGDL_PER_MMOL;
  }

  function convertNitrogenValue(value, fromType, fromUnit, toType, toUnit) {
    if (value === null || !Number.isFinite(value)) return value;
    if (fromType === toType && fromUnit === toUnit) return value;

    // Convertir primero a mmol/L (base común para Urea y BUN)
    var mmol;
    if (fromUnit === 'mmol/L') {
      mmol = value;
    } else {
      mmol = fromType === 'bun'
        ? value / BUN_MGDL_PER_MMOL
        : value / UREA_MGDL_PER_MMOL;
    }

    if (toUnit === 'mmol/L') return mmol;
    return toType === 'bun'
      ? mmol * BUN_MGDL_PER_MMOL
      : mmol * UREA_MGDL_PER_MMOL;
  }

  function getSymbolicFormula(glucoseUnit, nitrogenType, nitrogenUnit, lang) {
    var en = isEn(lang);
    var gluExpr = glucoseUnit === 'mmol/L' ? (en ? 'Glucose' : 'Glucosa') : (en ? '(Glucose / 18)' : '(Glucosa / 18)');
    var nitLabel = nitrogenType === 'bun' ? 'BUN' : 'Urea';
    var nitExpr;
    if (nitrogenUnit === 'mmol/L') {
      nitExpr = nitLabel;
    } else {
      nitExpr = nitrogenType === 'bun' ? (en ? '(BUN / 2.8)' : '(BUN / 2,8)') : '(Urea / 6)';
    }
    return {
      total: (en ? 'Total Osm = 2 × Na⁺ + ' : 'Osm Total = 2 × Na⁺ + ') + gluExpr + ' + ' + nitExpr,
      effective: (en ? 'Effective Osm = 2 × Na⁺ + ' : 'Osm Efectiva = 2 × Na⁺ + ') + gluExpr
    };
  }

  function buildCalculatedFormula(params, result, lang) {
    var en = isEn(lang);
    var activeLang = en ? 'en' : 'es';
    var f = function (v, d) { return utils.formatNumber(v, d, activeLang); };
    var gluUnit = params.glucoseUnit;
    var nitType = params.nitrogenType;
    var nitUnit = params.nitrogenUnit;

    if (result.effective === null) {
      return en
        ? 'Enter Sodium and Glucose to see the step-by-step substitution.'
        : 'Completá Sodio y Glucosa para ver la sustitución paso a paso.';
    }

    var naPart = '2 × ' + f(params.sodium, 1);
    var gluPart = gluUnit === 'mmol/L'
      ? f(params.glucose, 1)
      : '(' + f(params.glucose, 0) + ' / 18)';

    var effLine = (en ? 'Effective = ' : 'Efectiva = ') + naPart + ' + ' + gluPart + ' = ' +
      f(result.naTerm, 1) + ' + ' + f(result.gluTerm, 1) + ' = ' +
      f(result.effective, 1) + ' mOsm/L';

    if (result.total === null) {
      return effLine;
    }

    var nitPart;
    if (nitUnit === 'mmol/L') {
      nitPart = f(params.nitrogenValue, 1);
    } else {
      nitPart = '(' + f(params.nitrogenValue, 1) + ' / ' + (nitType === 'bun' ? (en ? '2.8' : '2,8') : '6') + ')';
    }

    var totLine = 'Total = ' + f(result.naTerm, 1) + ' + ' + f(result.gluTerm, 1) +
      ' + ' + nitPart + ' = ' + f(result.total, 1) + ' mOsm/L';

    return totLine + '\n' + effLine;
  }

  // ---------- Enlace con el DOM ----------
  function mountUI() {
    var sodiumInput = document.getElementById('sodium');
    var sodiumUnitSelect = document.getElementById('sodium-unit');
    var glucoseInput = document.getElementById('glucose');
    var glucoseUnitSelect = document.getElementById('glucose-unit');
    var nitrogenInput = document.getElementById('nitrogen');
    var nitrogenUnitSelect = document.getElementById('nitrogen-unit');
    var nitrogenLabel = document.getElementById('nitrogen-label');
    var nitrogenRef = document.getElementById('nitrogen-ref');
    var glucoseRef = document.getElementById('glucose-ref');
    var breakdownNitrogenName = document.getElementById('breakdown-nitrogen-name');
    var typeButtons = Array.prototype.slice.call(document.querySelectorAll('[data-nitrogen-type]'));
    var presetButtons = Array.prototype.slice.call(document.querySelectorAll('[data-preset]'));
    var copyBtn = document.getElementById('copy-result');
    var resetBtn = document.getElementById('reset-form');

    if (!sodiumInput || !glucoseInput || !nitrogenInput) return;

    var state = {
      glucoseUnit: glucoseUnitSelect ? glucoseUnitSelect.value : 'mg/dL',
      nitrogenType: 'urea',
      nitrogenUnit: nitrogenUnitSelect ? nitrogenUnitSelect.value : 'mg/dL'
    };

    var elTotalValue = document.getElementById('total-value');
    var elTotalBadge = document.getElementById('total-badge');
    var elEffectiveValue = document.getElementById('effective-value');
    var elEffectiveBadge = document.getElementById('effective-badge');
    var elGaugeMarker = document.getElementById('gauge-marker');
    var elFormulaSymbolic = document.getElementById('formula-symbolic');
    var elFormulaCalc = document.getElementById('formula-calc');
    var elBreakdownNa = document.getElementById('breakdown-na');
    var elBreakdownGlu = document.getElementById('breakdown-glu');
    var elBreakdownNit = document.getElementById('breakdown-nitrogen');
    var elClinicalNote = document.getElementById('clinical-note');
    var elLiveExample = document.getElementById('live-example-text');

    function setFieldMessage(fieldId, rowId, errorText, warningText) {
      var msgEl = document.getElementById(fieldId + '-message');
      var rowEl = document.getElementById(rowId);
      if (rowEl) {
        rowEl.classList.toggle('is-invalid', Boolean(errorText));
      }
      if (!msgEl) return;
      if (errorText) {
        msgEl.textContent = errorText;
        msgEl.className = 'field-message field-message--error';
        msgEl.hidden = false;
      } else if (warningText) {
        msgEl.textContent = warningText;
        msgEl.className = 'field-message field-message--warning';
        msgEl.hidden = false;
      } else {
        msgEl.textContent = '';
        msgEl.hidden = true;
      }
    }

    function updateMetadataLabels() {
      var en = isEn();
      if (glucoseRef) {
        if (en) {
          glucoseRef.textContent = state.glucoseUnit === 'mmol/L'
            ? 'Fasting ref.: 3.9–5.6 mmol/L'
            : 'Fasting ref.: 70–100 mg/dL';
        } else {
          glucoseRef.textContent = state.glucoseUnit === 'mmol/L'
            ? 'Ref. ayuno: 3,9–5,6 mmol/L'
            : 'Ref. ayuno: 70–100 mg/dL';
        }
      }
      glucoseInput.placeholder = state.glucoseUnit === 'mmol/L' ? (en ? 'e.g., 5.0' : 'Ej: 5,0') : (en ? 'e.g., 90' : 'Ej: 90');

      var isBun = state.nitrogenType === 'bun';
      if (nitrogenLabel) {
        nitrogenLabel.textContent = en
          ? (isBun ? 'BUN (blood urea nitrogen)' : 'Serum urea')
          : (isBun ? 'BUN (nitrógeno ureico)' : 'Urea sérica');
      }
      if (nitrogenRef) {
        if (state.nitrogenUnit === 'mmol/L') {
          nitrogenRef.textContent = en ? 'Ref.: 2.5–7.5 mmol/L' : 'Ref.: 2,5–7,5 mmol/L';
        } else {
          nitrogenRef.textContent = isBun ? 'Ref.: 7–20 mg/dL' : 'Ref.: 15–45 mg/dL';
        }
      }
      nitrogenInput.placeholder = state.nitrogenUnit === 'mmol/L'
        ? (en ? 'e.g., 5.0' : 'Ej: 5,0')
        : (isBun ? (en ? 'e.g., 14' : 'Ej: 14') : (en ? 'e.g., 30' : 'Ej: 30'));

      if (breakdownNitrogenName) {
        breakdownNitrogenName.innerHTML = (isBun ? 'BUN' : 'Urea') +
          '<span class="breakdown-list__tag">' + (en ? 'Ineffective osmole' : 'Osmol inefectivo') + '</span>';
      }

      typeButtons.forEach(function (btn) {
        var active = btn.dataset.nitrogenType === state.nitrogenType;
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    function clearActivePreset() {
      presetButtons.forEach(function (btn) {
        btn.classList.remove('is-active');
      });
    }

    function readParams() {
      return {
        sodium: utils.parseLocaleNumber(sodiumInput.value),
        sodiumUnit: sodiumUnitSelect ? sodiumUnitSelect.value : 'mEq/L',
        glucose: utils.parseLocaleNumber(glucoseInput.value),
        glucoseUnit: state.glucoseUnit,
        nitrogenType: state.nitrogenType,
        nitrogenValue: utils.parseLocaleNumber(nitrogenInput.value),
        nitrogenUnit: state.nitrogenUnit
      };
    }

    var latestCopyText = '';

    function render() {
      var en = isEn();
      var activeLang = en ? 'en' : 'es';
      var params = readParams();
      var res = computeOsmolarity(params, activeLang);
      var f = function (v, d) { return utils.formatNumber(v, d, activeLang); };

      setFieldMessage('sodium', 'sodium-row', res.errors.sodium, res.warnings.sodium);
      setFieldMessage('glucose', 'glucose-row', res.errors.glucose, res.warnings.glucose);
      setFieldMessage('nitrogen', 'nitrogen-row', res.errors.nitrogen, res.warnings.nitrogen);

      if (elTotalValue) {
        elTotalValue.textContent = f(res.total, 1);
      }
      if (elTotalBadge) {
        elTotalBadge.textContent = res.totalClass.label;
        elTotalBadge.dataset.status = res.totalClass.status;
      }

      if (elEffectiveValue) {
        elEffectiveValue.textContent = f(res.effective, 1);
      }
      if (elEffectiveBadge) {
        elEffectiveBadge.textContent = res.effectiveClass.label;
        elEffectiveBadge.dataset.status = res.effectiveClass.status;
      }

      if (elGaugeMarker) {
        if (res.gaugePercent === null) {
          elGaugeMarker.dataset.hidden = 'true';
        } else {
          elGaugeMarker.dataset.hidden = 'false';
          elGaugeMarker.style.left = res.gaugePercent.toFixed(2) + '%';
        }
      }

      var sym = getSymbolicFormula(params.glucoseUnit, params.nitrogenType, params.nitrogenUnit, activeLang);
      if (elFormulaSymbolic) {
        elFormulaSymbolic.textContent = sym.total;
      }
      if (elFormulaCalc) {
        elFormulaCalc.style.whiteSpace = 'pre-line';
        elFormulaCalc.textContent = buildCalculatedFormula(params, res, activeLang);
      }

      if (elBreakdownNa) {
        elBreakdownNa.textContent = res.naTerm !== null ? f(res.naTerm, 1) + ' mOsm/L' : '—';
      }
      if (elBreakdownGlu) {
        elBreakdownGlu.textContent = res.gluTerm !== null ? f(res.gluTerm, 1) + ' mOsm/L' : '—';
      }
      if (elBreakdownNit) {
        elBreakdownNit.textContent = res.nitrogenTerm !== null ? f(res.nitrogenTerm, 1) + ' mOsm/L' : '—';
      }

      if (elClinicalNote) {
        if (res.note) {
          elClinicalNote.textContent = res.note.text;
          elClinicalNote.className = res.note.variant === 'warning'
            ? 'clinical-note clinical-note--warning'
            : 'clinical-note';
          elClinicalNote.hidden = false;
        } else {
          elClinicalNote.hidden = true;
        }
      }

      if (elLiveExample) {
        if (res.total !== null && res.effective !== null) {
          var nitWord = params.nitrogenType === 'bun' ? 'BUN' : 'Urea';
          if (en) {
            elLiveExample.textContent = 'With your current values (Na⁺ ' + f(params.sodium, 1) + ' ' +
              params.sodiumUnit + ', Glucose ' + f(params.glucose, params.glucoseUnit === 'mmol/L' ? 1 : 0) + ' ' +
              params.glucoseUnit + ', ' + nitWord + ' ' + f(params.nitrogenValue, 1) + ' ' + params.nitrogenUnit +
              '), total osmolarity is ' + f(res.total, 1) + ' mOsm/L (' + res.totalClass.label.toLowerCase() +
              ') and effective osmolarity is ' + f(res.effective, 1) + ' mOsm/L (' + res.effectiveClass.label.toLowerCase() + ').';
          } else {
            elLiveExample.textContent = 'Con tus datos actuales (Na⁺ ' + f(params.sodium, 1) + ' ' +
              params.sodiumUnit + ', Glucosa ' + f(params.glucose, params.glucoseUnit === 'mmol/L' ? 1 : 0) + ' ' +
              params.glucoseUnit + ', ' + nitWord + ' ' + f(params.nitrogenValue, 1) + ' ' + params.nitrogenUnit +
              '), la osmolaridad total es ' + f(res.total, 1) + ' mOsm/L (' + res.totalClass.label.toLowerCase() +
              ') y la efectiva es ' + f(res.effective, 1) + ' mOsm/L (' + res.effectiveClass.label.toLowerCase() + ').';
          }
        } else if (res.effective !== null) {
          elLiveExample.textContent = en
            ? 'With your current Sodium and Glucose values, effective osmolarity is ' + f(res.effective, 1) + ' mOsm/L. Add Urea or BUN to complete total osmolarity.'
            : 'Con tus datos actuales de Sodio y Glucosa, la osmolaridad efectiva es ' + f(res.effective, 1) + ' mOsm/L. Sumá Urea o BUN para completar la osmolaridad total.';
        } else {
          elLiveExample.textContent = en
            ? 'Enter values in the calculator above to see the didactic summary updated for your case.'
            : 'Ingresá valores en la calculadora superior para ver el resumen didáctico actualizado con tu caso.';
        }
      }

      var nitText = params.nitrogenValue !== null
        ? (params.nitrogenType === 'bun' ? 'BUN' : 'Urea') + ': ' + f(params.nitrogenValue, 1) + ' ' + params.nitrogenUnit
        : (params.nitrogenType === 'bun' ? 'BUN' : 'Urea') + (en ? ': not entered' : ': no ingresado');

      latestCopyText = en
        ? [
            'CalcFisio — Plasma Osmolarity',
            'Sodium: ' + (params.sodium !== null ? f(params.sodium, 1) + ' ' + params.sodiumUnit : '—'),
            'Glucose: ' + (params.glucose !== null ? f(params.glucose, params.glucoseUnit === 'mmol/L' ? 1 : 0) + ' ' + params.glucoseUnit : '—'),
            nitText,
            'Total Osmolarity: ' + (res.total !== null ? f(res.total, 1) + ' mOsm/L (' + res.totalClass.label + ')' : '—') + ' [Ref. 275–295]',
            'Effective Osmolarity (Tonicity): ' + (res.effective !== null ? f(res.effective, 1) + ' mOsm/L (' + res.effectiveClass.label + ')' : '—') + ' [Ref. 275–290]'
          ].join('\n')
        : [
            'CalcFisio — Osmolaridad Plasmática',
            'Sodio: ' + (params.sodium !== null ? f(params.sodium, 1) + ' ' + params.sodiumUnit : '—'),
            'Glucosa: ' + (params.glucose !== null ? f(params.glucose, params.glucoseUnit === 'mmol/L' ? 1 : 0) + ' ' + params.glucoseUnit : '—'),
            nitText,
            'Osmolaridad Total: ' + (res.total !== null ? f(res.total, 1) + ' mOsm/L (' + res.totalClass.label + ')' : '—') + ' [Ref. 275–295]',
            'Osmolaridad Efectiva (Tonicidad): ' + (res.effective !== null ? f(res.effective, 1) + ' mOsm/L (' + res.effectiveClass.label + ')' : '—') + ' [Ref. 275–290]'
          ].join('\n');
    }

    function applyPreset(name) {
      var p = PRESETS[name];
      if (!p) return;
      state.glucoseUnit = p.glucoseUnit;
      state.nitrogenType = p.nitrogenType;
      state.nitrogenUnit = p.nitrogenUnit;

      sodiumInput.value = utils.formatInputValue(p.sodium, 1);
      if (sodiumUnitSelect) sodiumUnitSelect.value = p.sodiumUnit;
      glucoseInput.value = utils.formatInputValue(p.glucose, 1);
      if (glucoseUnitSelect) glucoseUnitSelect.value = p.glucoseUnit;
      nitrogenInput.value = utils.formatInputValue(p.nitrogenValue, 1);
      if (nitrogenUnitSelect) nitrogenUnitSelect.value = p.nitrogenUnit;

      presetButtons.forEach(function (btn) {
        btn.classList.toggle('is-active', btn.dataset.preset === name);
      });
      updateMetadataLabels();
      render();
    }

    // Listeners de inputs numéricos
    [sodiumInput, glucoseInput, nitrogenInput].forEach(function (input) {
      input.addEventListener('input', function () {
        clearActivePreset();
        render();
      });
    });

    if (sodiumUnitSelect) {
      sodiumUnitSelect.addEventListener('change', render);
    }

    // Conversión automática al cambiar unidad de glucosa
    if (glucoseUnitSelect) {
      glucoseUnitSelect.addEventListener('change', function () {
        var newUnit = glucoseUnitSelect.value;
        var currentVal = utils.parseLocaleNumber(glucoseInput.value);
        if (currentVal !== null && currentVal >= 0) {
          var converted = convertGlucoseValue(currentVal, state.glucoseUnit, newUnit);
          glucoseInput.value = utils.formatInputValue(converted, newUnit === 'mmol/L' ? 1 : 0);
        }
        state.glucoseUnit = newUnit;
        updateMetadataLabels();
        render();
      });
    }

    // Cambio Urea <-> BUN con conversión automática
    typeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var newType = btn.dataset.nitrogenType === 'bun' ? 'bun' : 'urea';
        if (newType === state.nitrogenType) return;
        var currentVal = utils.parseLocaleNumber(nitrogenInput.value);
        if (currentVal !== null && currentVal >= 0) {
          var converted = convertNitrogenValue(
            currentVal,
            state.nitrogenType,
            state.nitrogenUnit,
            newType,
            state.nitrogenUnit
          );
          nitrogenInput.value = utils.formatInputValue(converted, 1);
        }
        state.nitrogenType = newType;
        clearActivePreset();
        updateMetadataLabels();
        render();
      });
    });

    // Cambio unidad Urea/BUN mg/dL <-> mmol/L con conversión automática
    if (nitrogenUnitSelect) {
      nitrogenUnitSelect.addEventListener('change', function () {
        var newUnit = nitrogenUnitSelect.value;
        var currentVal = utils.parseLocaleNumber(nitrogenInput.value);
        if (currentVal !== null && currentVal >= 0) {
          var converted = convertNitrogenValue(
            currentVal,
            state.nitrogenType,
            state.nitrogenUnit,
            state.nitrogenType,
            newUnit
          );
          nitrogenInput.value = utils.formatInputValue(converted, 1);
        }
        state.nitrogenUnit = newUnit;
        updateMetadataLabels();
        render();
      });
    }

    presetButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.dataset.preset);
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        utils.copyToClipboard(latestCopyText, copyBtn);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        applyPreset('normal');
      });
    }

    // Inicializar con valores fisiológicos normales para demostrar la herramienta de inmediato
    applyPreset('normal');
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountUI);
    } else {
      mountUI();
    }
  }

  return {
    GLUCOSE_MGDL_PER_MMOL: GLUCOSE_MGDL_PER_MMOL,
    UREA_MGDL_PER_MMOL: UREA_MGDL_PER_MMOL,
    BUN_MGDL_PER_MMOL: BUN_MGDL_PER_MMOL,
    UREA_PER_BUN: UREA_PER_BUN,
    PRESETS: PRESETS,
    computeOsmolarity: computeOsmolarity,
    classifyTotal: classifyTotal,
    classifyEffective: classifyEffective,
    convertGlucoseValue: convertGlucoseValue,
    convertNitrogenValue: convertNitrogenValue,
    getSymbolicFormula: getSymbolicFormula
  };
});
