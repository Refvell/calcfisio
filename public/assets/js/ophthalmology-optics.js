/**
 * CalcFisio — Módulo de Óptica y Refracción (Oftalmología)
 * Incluye:
 *  1. Conversor de Agudeza Visual (Snellen pies/metros, Decimal, LogMAR, Jaeger)
 *  2. Transposición de Cilindros y Equivalente Esférico (+ cruz óptica SVG)
 *  3. Conversión de Distancia al Vértice (esfera y esferocilíndrica)
 *  4. Adición para Presbicia / Potencia de Lectura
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
    root.CalcFisioOptics = api;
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
    var d = typeof dec === 'number' ? dec : 2;
    var r = Number(val.toFixed(d));
    if (Object.is(r, -0)) r = 0;
    var sign = r > 0 ? '+' : (r < 0 ? '−' : '');
    return sign + fmt(Math.abs(r), d, active) + (unit ? ' ' + unit : '');
  }

  function parseNum(raw) {
    return utils && typeof utils.parseLocaleNumber === 'function'
      ? utils.parseLocaleNumber(raw)
      : (raw === '' || raw === null || raw === undefined ? null : Number(raw));
  }

  function roundQuarter(val) {
    var r = Math.round(val * 4) / 4;
    return Object.is(r, -0) ? 0 : r;
  }

  function normalizeAxis(axis) {
    if (axis === null || axis === undefined || !Number.isFinite(axis)) return 180;
    var a = Math.round(axis);
    return (((a - 1) % 180) + 180) % 180 + 1;
  }

  function formatRx(sphere, cylinder, axis, lang) {
    var active = isEn(lang) ? 'en' : 'es';
    var sphStr = Math.abs(sphere) < 0.005 ? (active === 'en' ? 'Plano (0.00)' : 'Plano (0,00)') : fmtSigned(sphere, 2, '', active);
    if (Math.abs(cylinder) < 0.005) {
      return sphStr + (active === 'en' ? ' D sph' : ' D esf');
    }
    var ax = normalizeAxis(axis);
    return sphStr + ' ' + fmtSigned(cylinder, 2, '', active) + ' × ' + ax + '°';
  }

  // =========================================================================
  // 1. Conversor de Agudeza Visual
  // =========================================================================

  var JAEGER_TABLE = [
    { jaeger: 'J1+', ftDen: 20, mDen: 6, decimal: 1.00, logMAR: 0.00, pt: 3 },
    { jaeger: 'J1', ftDen: 25, mDen: 7.5, decimal: 0.80, logMAR: 0.10, pt: 4 },
    { jaeger: 'J2', ftDen: 30, mDen: 9, decimal: 0.67, logMAR: 0.18, pt: 5 },
    { jaeger: 'J3', ftDen: 40, mDen: 12, decimal: 0.50, logMAR: 0.30, pt: 6 },
    { jaeger: 'J4', ftDen: 45, mDen: 13.5, decimal: 0.44, logMAR: 0.35, pt: 7 },
    { jaeger: 'J5', ftDen: 50, mDen: 15, decimal: 0.40, logMAR: 0.40, pt: 8 },
    { jaeger: 'J6', ftDen: 60, mDen: 18, decimal: 0.33, logMAR: 0.48, pt: 9 },
    { jaeger: 'J7', ftDen: 70, mDen: 21, decimal: 0.29, logMAR: 0.54, pt: 10 },
    { jaeger: 'J8', ftDen: 80, mDen: 24, decimal: 0.25, logMAR: 0.60, pt: 11 },
    { jaeger: 'J10', ftDen: 100, mDen: 30, decimal: 0.20, logMAR: 0.70, pt: 14 },
    { jaeger: 'J12', ftDen: 125, mDen: 38, decimal: 0.16, logMAR: 0.80, pt: 16 },
    { jaeger: 'J14', ftDen: 160, mDen: 48, decimal: 0.125, logMAR: 0.90, pt: 18 },
    { jaeger: 'J16', ftDen: 200, mDen: 60, decimal: 0.10, logMAR: 1.00, pt: 20 }
  ];

  var VA_REFERENCE_TABLE = [
    { tenthsNum: 12, ftDen: 16, mDen: 5, decimal: 1.20, logMAR: -0.08, jaeger: '< J1+' },
    { tenthsNum: 10, ftDen: 20, mDen: 6, decimal: 1.00, logMAR: 0.00, jaeger: 'J1+' },
    { tenthsNum: 9, ftDen: 22, mDen: 6.7, decimal: 0.90, logMAR: 0.05, jaeger: 'J1+' },
    { tenthsNum: 8, ftDen: 25, mDen: 7.5, decimal: 0.80, logMAR: 0.10, jaeger: 'J1' },
    { tenthsNum: 7, ftDen: 29, mDen: 8.6, decimal: 0.70, logMAR: 0.15, jaeger: 'J2' },
    { tenthsNum: 6, ftDen: 33, mDen: 10, decimal: 0.60, logMAR: 0.22, jaeger: 'J2' },
    { tenthsNum: 5, ftDen: 40, mDen: 12, decimal: 0.50, logMAR: 0.30, jaeger: 'J3' },
    { tenthsNum: 4, ftDen: 50, mDen: 15, decimal: 0.40, logMAR: 0.40, jaeger: 'J5' },
    { tenthsNum: 3, ftDen: 67, mDen: 20, decimal: 0.30, logMAR: 0.52, jaeger: 'J7' },
    { tenthsNum: 2, ftDen: 100, mDen: 30, decimal: 0.20, logMAR: 0.70, jaeger: 'J10' },
    { tenthsNum: 1, ftDen: 200, mDen: 60, decimal: 0.10, logMAR: 1.00, jaeger: 'J16' },
    { tenthsNum: 0.5, ftDen: 400, mDen: 120, decimal: 0.05, logMAR: 1.30, jaeger: '> J16' }
  ];

  function formatTenths(decimal, lang) {
    var active = isEn(lang) ? 'en' : 'es';
    var t = decimal * 10;
    if (t < 0.05) return active === 'en' ? '< 0.5/10' : '< 0,5/10';
    if (t >= 1 && Math.abs(t - Math.round(t)) < 0.04) {
      return Math.round(t) + '/10';
    }
    return fmt(t, 1, active) + '/10';
  }

  function formatDenom(d) {
    if (d < 10 && Math.abs(d - Math.round(d)) > 0.05) {
      return String(Math.round(d * 2) / 2);
    }
    if (d < 20 && Math.abs(d - Math.round(d)) > 0.2) {
      return d.toFixed(1);
    }
    return String(Math.round(d));
  }

  function classifyVisualAcuity(logMAR, lang) {
    var en = isEn(lang);
    if (logMAR <= 0.101) {
      return { status: 'normal', label: en ? 'Normal vision' : 'Visión normal' };
    }
    if (logMAR <= 0.301) {
      return { status: 'normal', label: en ? 'Near-normal / Functional' : 'Casi normal / Funcional' };
    }
    if (logMAR <= 0.501) {
      return { status: 'low', label: en ? 'Mild visual impairment' : 'Deficiencia visual leve' };
    }
    if (logMAR <= 1.001) {
      return { status: 'high', label: en ? 'Moderate visual impairment' : 'Deficiencia visual moderada' };
    }
    if (logMAR <= 1.301) {
      return { status: 'critical', label: en ? 'Severe visual impairment' : 'Deficiencia visual severa' };
    }
    return { status: 'critical', label: en ? 'Profound / Legal blindness range' : 'Baja visión profunda / Ceguera legal' };
  }

  function convertVisualAcuity(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var mode = opts.mode || 'snellen_ft';
    var decimal = null;

    if (mode === 'snellen_ft' || mode === 'snellen_m') {
      var num = opts.num;
      var den = opts.den;
      if (!Number.isFinite(num) || !Number.isFinite(den) || num <= 0 || den <= 0) {
        return { valid: false, error: en ? 'Enter positive numerator and denominator values.' : 'Ingresá un numerador y denominador positivos.' };
      }
      decimal = num / den;
    } else if (mode === 'tenths') {
      if (!Number.isFinite(opts.value) || opts.value < 0.05 || opts.value > 30) {
        return {
          valid: false,
          error: en ? 'Enter a value between 0.5 and 30 (out of 10).' : 'Ingresá un valor entre 0,5 y 30 (sobre 10).'
        };
      }
      decimal = opts.value / 10;
    } else if (mode === 'decimal') {
      if (!Number.isFinite(opts.value) || opts.value <= 0) {
        return { valid: false, error: en ? 'Enter a decimal acuity greater than 0.' : 'Ingresá una agudeza decimal mayor que 0.' };
      }
      decimal = opts.value;
    } else if (mode === 'logmar') {
      if (!Number.isFinite(opts.value) || opts.value < -0.5 || opts.value > 2.5) {
        return { valid: false, error: en ? 'Enter a LogMAR value between −0.50 and +2.50.' : 'Ingresá un valor LogMAR entre −0,50 y +2,50.' };
      }
      decimal = Math.pow(10, -opts.value);
    } else if (mode === 'jaeger') {
      var row = JAEGER_TABLE.find(function (r) { return r.jaeger === opts.jaeger; });
      if (!row) {
        return { valid: false, error: en ? 'Select a valid Jaeger notation.' : 'Seleccioná una notación Jaeger válida.' };
      }
      decimal = row.decimal;
    } else {
      return { valid: false, error: en ? 'Unsupported mode.' : 'Modo no compatible.' };
    }

    if (decimal > 3.0 || decimal < 0.005) {
      return {
        valid: false,
        error: en
          ? 'Value out of physiological optotype range (Decimal 0.005–3.00).'
          : 'Valor fuera del rango fisiológico de optotipos (Decimal 0,005–3,00).'
      };
    }

    var logMAR = -Math.log10(decimal);
    if (Object.is(logMAR, -0) || Math.abs(logMAR) < 1e-6) logMAR = 0;
    var snellenFtDen = 20 / decimal;
    var snellenMDen = 6 / decimal;
    var mar = 1 / decimal;
    var etdrsLetters = Math.max(0, Math.min(100, Math.round(85 - 50 * logMAR)));

    // Nearest Jaeger row
    var nearest = JAEGER_TABLE[0];
    var bestDiff = Math.abs(nearest.logMAR - logMAR);
    for (var i = 1; i < JAEGER_TABLE.length; i++) {
      var diff = Math.abs(JAEGER_TABLE[i].logMAR - logMAR);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearest = JAEGER_TABLE[i];
      }
    }
    var jaegerDisplay = nearest.jaeger;
    if (logMAR > 1.05) jaegerDisplay = '> J16';
    else if (logMAR < -0.05) jaegerDisplay = '< J1+';

    return {
      valid: true,
      decimal: decimal,
      tenthsValue: decimal * 10,
      tenths: formatTenths(decimal, activeLang),
      logMAR: logMAR,
      snellenFtDen: snellenFtDen,
      snellenMDen: snellenMDen,
      snellenFt: '20/' + formatDenom(snellenFtDen),
      snellenM: '6/' + formatDenom(snellenMDen),
      jaeger: jaegerDisplay,
      nearestJaeger: nearest.jaeger,
      nearestPt: nearest.pt,
      mar: mar,
      etdrsLetters: etdrsLetters,
      category: classifyVisualAcuity(logMAR, activeLang)
    };
  }

  // =========================================================================
  // 2. Transposición de Cilindros y Equivalente Esférico
  // =========================================================================

  function transposeCylinder(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var sphere = opts.sphere;
    var cylinder = opts.cylinder;
    var axis = opts.axis;

    if (!Number.isFinite(sphere) || !Number.isFinite(cylinder)) {
      return { valid: false, error: en ? 'Enter valid sphere and cylinder values.' : 'Ingresá valores válidos de esfera y cilindro.' };
    }
    if (Math.abs(sphere) > 35 || Math.abs(cylinder) > 20) {
      return { valid: false, error: en ? 'Enter realistic values (Sph ±35 D, Cyl ±20 D).' : 'Ingresá valores realistas (Esf ±35 D, Cil ±20 D).' };
    }

    var isSpherical = Math.abs(cylinder) < 1e-9;
    var normAxis = isSpherical ? null : normalizeAxis(axis);
    var se = sphere + cylinder / 2;

    if (isSpherical) {
      return {
        valid: true,
        isSpherical: true,
        original: { sphere: sphere, cylinder: 0, axis: null, text: formatRx(sphere, 0, null, activeLang) },
        transposed: { sphere: sphere, cylinder: 0, axis: null, text: formatRx(sphere, 0, null, activeLang) },
        sphericalEquivalent: se,
        m1: { power: sphere, axis: 180 },
        m2: { power: sphere, axis: 90 },
        orientation: 'spherical',
        orientationLabel: en ? 'Spherical (no astigmatism)' : 'Esférico (sin astigmatismo)',
        refractiveClass: Math.abs(sphere) < 0.005
          ? (en ? 'Emmetropia' : 'Emetropía')
          : (sphere < 0 ? (en ? 'Simple myopia' : 'Miopía') : (en ? 'Simple hyperopia' : 'Hipermetropía')),
        steps: [
          en ? 'Cylinder is 0.00 D: no transposition is needed.' : 'El cilindro es 0,00 D: no se requiere transposición.',
          (en ? 'Spherical equivalent = ' : 'Equivalente esférico = ') + fmtSigned(sphere, 2, 'D', activeLang)
        ]
      };
    }

    var tSphere = sphere + cylinder;
    var tCylinder = -cylinder;
    var tAxis = normAxis <= 90 ? normAxis + 90 : normAxis - 90;

    var m1 = { power: sphere, axis: normAxis };
    var m2 = { power: sphere + cylinder, axis: tAxis };

    var minusAxis = cylinder < 0 ? normAxis : tAxis;
    var orientation;
    var orientationLabel;
    if (minusAxis <= 30 || minusAxis >= 150) {
      orientation = 'WTR';
      orientationLabel = en ? 'With-the-rule (WTR)' : 'Con la regla (WTR)';
    } else if (minusAxis >= 60 && minusAxis <= 120) {
      orientation = 'ATR';
      orientationLabel = en ? 'Against-the-rule (ATR)' : 'Contra la regla (ATR)';
    } else {
      orientation = 'oblique';
      orientationLabel = en ? 'Oblique astigmatism' : 'Astigmatismo oblicuo';
    }

    var p1 = m1.power;
    var p2 = m2.power;
    var refractiveClass;
    if (p1 < -0.005 && p2 < -0.005) refractiveClass = en ? 'Compound myopic astigmatism' : 'Astigmatismo miópico compuesto';
    else if ((p1 < -0.005 && Math.abs(p2) <= 0.005) || (p2 < -0.005 && Math.abs(p1) <= 0.005)) refractiveClass = en ? 'Simple myopic astigmatism' : 'Astigmatismo miópico simple';
    else if (p1 > 0.005 && p2 > 0.005) refractiveClass = en ? 'Compound hyperopic astigmatism' : 'Astigmatismo hipermetrópico compuesto';
    else if ((p1 > 0.005 && Math.abs(p2) <= 0.005) || (p2 > 0.005 && Math.abs(p1) <= 0.005)) refractiveClass = en ? 'Simple hyperopic astigmatism' : 'Astigmatismo hipermetrópico simple';
    else refractiveClass = en ? 'Mixed astigmatism' : 'Astigmatismo mixto';

    var steps = [
      (en ? 'New sphere = Sphere + Cylinder = ' : 'Nueva esfera = Esfera + Cilindro = ') +
        fmtSigned(sphere, 2, '', activeLang) + ' + (' + fmtSigned(cylinder, 2, '', activeLang) + ') = ' +
        fmtSigned(tSphere, 2, 'D', activeLang),
      (en ? 'New cylinder = opposite sign = ' : 'Nuevo cilindro = invertir signo = ') +
        fmtSigned(tCylinder, 2, 'D', activeLang),
      (en ? 'New axis = rotate 90° (' : 'Nuevo eje = rotar 90° (') +
        normAxis + '° ' + (normAxis <= 90 ? '+ 90°' : '− 90°') + ') = ' + tAxis + '°'
    ];

    return {
      valid: true,
      isSpherical: false,
      original: { sphere: sphere, cylinder: cylinder, axis: normAxis, text: formatRx(sphere, cylinder, normAxis, activeLang) },
      transposed: { sphere: tSphere, cylinder: tCylinder, axis: tAxis, text: formatRx(tSphere, tCylinder, tAxis, activeLang) },
      sphericalEquivalent: se,
      m1: m1,
      m2: m2,
      orientation: orientation,
      orientationLabel: orientationLabel,
      refractiveClass: refractiveClass,
      steps: steps
    };
  }

  function buildOpticalCrossSvg(result, options) {
    var opts = options || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var isDark = Boolean(opts.dark);
    if (!result || !result.valid) return '';

    var palette = isDark
      ? { bg: '#161e29', ring: '#334155', m1: '#2dd4bf', m2: '#fb923c', text: '#f1f5f9', muted: '#94a3b8' }
      : { bg: '#ffffff', ring: '#cbd5e1', m1: '#0f766e', m2: '#ea580c', text: '#0f172a', muted: '#64748b' };

    var cx = 160;
    var cy = 140;
    var r = 68;

    function armPoints(deg, len) {
      var rad = (-deg) * (Math.PI / 180); // Tabo: 0° right, 90° top, 180° left
      return {
        x1: cx + Math.cos(rad) * len,
        y1: cy + Math.sin(rad) * len,
        x2: cx - Math.cos(rad) * len,
        y2: cy - Math.sin(rad) * len,
        lx: cx + Math.cos(rad) * (len + 36),
        ly: cy + Math.sin(rad) * (len + 28)
      };
    }

    var a1 = armPoints(result.m1.axis, r);
    var a2 = armPoints(result.m2.axis, r);

    var p1Text = fmtSigned(result.m1.power, 2, 'D', activeLang);
    var p2Text = fmtSigned(result.m2.power, 2, 'D', activeLang);

    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 280" role="img" aria-label="' + (en ? 'Optical cross diagram' : 'Diagrama de cruz óptica') + '" style="font-family: Inter, system-ui, sans-serif;">',
      '<rect width="320" height="280" rx="10" fill="' + palette.bg + '" />',
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + palette.ring + '" stroke-width="1" stroke-dasharray="3 4" />',
      '<line x1="' + a1.x1.toFixed(1) + '" y1="' + a1.y1.toFixed(1) + '" x2="' + a1.x2.toFixed(1) + '" y2="' + a1.y2.toFixed(1) + '" stroke="' + palette.m1 + '" stroke-width="3" stroke-linecap="round" />',
      '<line x1="' + a2.x1.toFixed(1) + '" y1="' + a2.y1.toFixed(1) + '" x2="' + a2.x2.toFixed(1) + '" y2="' + a2.y2.toFixed(1) + '" stroke="' + palette.m2 + '" stroke-width="3" stroke-linecap="round" />',
      '<circle cx="' + cx + '" cy="' + cy + '" r="4" fill="' + palette.text + '" />',
      '<text x="' + a1.lx.toFixed(1) + '" y="' + (a1.ly - 2).toFixed(1) + '" font-size="11" font-weight="700" fill="' + palette.m1 + '" text-anchor="middle">' + p1Text + '</text>',
      '<text x="' + a1.lx.toFixed(1) + '" y="' + (a1.ly + 11).toFixed(1) + '" font-size="9.5" fill="' + palette.muted + '" text-anchor="middle">' + result.m1.axis + '°</text>',
      '<text x="' + a2.lx.toFixed(1) + '" y="' + (a2.ly - 2).toFixed(1) + '" font-size="11" font-weight="700" fill="' + palette.m2 + '" text-anchor="middle">' + p2Text + '</text>',
      '<text x="' + a2.lx.toFixed(1) + '" y="' + (a2.ly + 11).toFixed(1) + '" font-size="9.5" fill="' + palette.muted + '" text-anchor="middle">' + result.m2.axis + '°</text>',
      '</svg>'
    ].join('');
  }

  // =========================================================================
  // 3. Conversión de Distancia al Vértice
  // =========================================================================

  function computeVertexDistance(input) {
    var opts = input || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var sphere = opts.sphere;
    var cylinder = Number.isFinite(opts.cylinder) ? opts.cylinder : 0;
    var axis = opts.axis;
    var dOld = opts.distanceOldMm;
    var dNew = opts.distanceNewMm;

    if (!Number.isFinite(sphere) || !Number.isFinite(dOld) || !Number.isFinite(dNew)) {
      return { valid: false, error: en ? 'Enter valid sphere and vertex distances.' : 'Ingresá valores válidos de esfera y distancias al vértice.' };
    }
    if (dOld < 0 || dOld > 35 || dNew < 0 || dNew > 35) {
      return { valid: false, error: en ? 'Vertex distances must be between 0 and 35 mm.' : 'Las distancias al vértice deben estar entre 0 y 35 mm.' };
    }

    var deltaM = (dOld - dNew) / 1000;
    var m1Old = sphere;
    var denom1 = 1 - deltaM * m1Old;
    if (Math.abs(denom1) < 0.05) {
      return { valid: false, error: en ? 'Extreme power approaches optical pole.' : 'Potencia extrema próxima al polo óptico.' };
    }
    var m1New = m1Old / denom1;

    var hasCyl = Math.abs(cylinder) >= 1e-9;
    var m2Old = m1Old + cylinder;
    var m2New = m1New;
    var newCylinder = 0;
    var newAxis = null;

    if (hasCyl) {
      var denom2 = 1 - deltaM * m2Old;
      if (Math.abs(denom2) < 0.05) {
        return { valid: false, error: en ? 'Extreme meridian power approaches optical pole.' : 'Potencia meridional extrema próxima al polo óptico.' };
      }
      m2New = m2Old / denom2;
      newCylinder = m2New - m1New;
      newAxis = normalizeAxis(axis);
    }

    var roundedSph = roundQuarter(m1New);
    var roundedCyl = hasCyl ? roundQuarter(newCylinder) : 0;
    var diffSphere = m1New - sphere;
    var clinicallySignificant = Math.abs(m1Old) >= 4 || Math.abs(m2Old) >= 4;

    return {
      valid: true,
      deltaMm: dOld - dNew,
      deltaM: deltaM,
      m1Old: m1Old,
      m1New: m1New,
      m2Old: m2Old,
      m2New: m2New,
      newSphere: m1New,
      newCylinder: newCylinder,
      newAxis: newAxis,
      roundedSphere: roundedSph,
      roundedCylinder: roundedCyl,
      exactText: formatRx(m1New, newCylinder, newAxis, activeLang),
      roundedText: formatRx(roundedSph, roundedCyl, newAxis, activeLang),
      diffSphere: diffSphere,
      clinicallySignificant: clinicallySignificant,
      note: clinicallySignificant
        ? (en
          ? 'Clinically significant adjustment (≥ ±4.00 D): moving a minus lens closer to the eye decreases required minus power; moving a plus lens closer increases required plus power.'
          : 'Ajuste clínicamente relevante (≥ ±4,00 D): al acercar una lente negativa al ojo disminuye el poder negativo necesario; al acercar una positiva aumenta el poder positivo requerido.')
        : (en
          ? 'Below ±4.00 D, vertex distance change is usually minimal (< 0.25 D), though it can still be checked for precision.'
          : 'Por debajo de ±4,00 D el cambio por distancia al vértice suele ser menor a 0,25 D, pero se puede verificar para mayor precisión.')
    };
  }

  // =========================================================================
  // DOM Mounts
  // =========================================================================

  function mountVisualAcuity() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var modeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-va-mode]'));
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-va-preset]'));
    var tenthsPresetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-va-tenths-preset]'));
    var groups = Array.prototype.slice.call(document.querySelectorAll('[data-va-group]'));
    var numEl = document.getElementById('va-num');
    var denEl = document.getElementById('va-den');
    var tenthsEl = document.getElementById('va-tenths');
    var decEl = document.getElementById('va-decimal');
    var logEl = document.getElementById('va-logmar');
    var jEl = document.getElementById('va-jaeger');
    var tableBody = document.getElementById('va-table-body');
    var copyBtn = document.getElementById('copy-result');
    var outTenths = document.getElementById('va-out-tenths');
    var outFt = document.getElementById('va-out-ft');
    var outM = document.getElementById('va-out-m');
    var outDec = document.getElementById('va-out-dec');
    var outLog = document.getElementById('va-out-log');
    var outJ = document.getElementById('va-out-jaeger');
    var outBadge = document.getElementById('va-badge');
    var outEtdrs = document.getElementById('va-out-etdrs');
    var outMar = document.getElementById('va-out-mar');
    var outError = document.getElementById('va-error');

    if (!outFt) return;

    var state = { mode: 'snellen_ft', copyText: '' };

    function renderTable(activeLogMAR) {
      if (!tableBody) return;
      tableBody.innerHTML = VA_REFERENCE_TABLE.map(function (row) {
        var isMatch = activeLogMAR !== null && Math.abs(row.logMAR - activeLogMAR) < 0.03;
        var tenthsLbl = formatTenths(row.decimal, activeLang);
        return '<tr data-va-row-tenths="' + row.tenthsNum + '" class="' + (isMatch ? 'is-highlighted' : '') + '">' +
          '<td class="mono"><strong>' + tenthsLbl + '</strong></td>' +
          '<td class="mono">20/' + row.ftDen + '</td>' +
          '<td class="mono">6/' + row.mDen + '</td>' +
          '<td class="mono">' + fmt(row.decimal, 2, activeLang) + '</td>' +
          '<td class="mono">' + fmtSigned(row.logMAR, 2, '', activeLang) + '</td>' +
          '<td class="mono">' + row.jaeger + '</td>' +
          '</tr>';
      }).join('');

      Array.prototype.slice.call(tableBody.querySelectorAll('[data-va-row-tenths]')).forEach(function (tr) {
        tr.addEventListener('click', function () {
          setMode('tenths');
          if (tenthsEl) tenthsEl.value = tr.dataset.vaRowTenths;
          render();
        });
      });
    }

    function setMode(mode) {
      state.mode = mode;
      modeBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.vaMode === mode));
      });
      groups.forEach(function (g) {
        var gm = g.dataset.vaGroup;
        g.hidden = !(gm === mode || (gm === 'snellen' && (mode === 'snellen_ft' || mode === 'snellen_m')));
      });
      if (mode === 'snellen_ft' && numEl && numEl.value === '6') {
        numEl.value = '20';
        if (denEl) denEl.value = '20';
      } else if (mode === 'snellen_m' && numEl && numEl.value === '20') {
        numEl.value = '6';
        if (denEl) denEl.value = '6';
      }
    }

    function render() {
      var val;
      if (state.mode === 'tenths') val = tenthsEl ? parseNum(tenthsEl.value) : 9;
      else if (state.mode === 'decimal') val = decEl ? parseNum(decEl.value) : 1;
      else val = logEl ? parseNum(logEl.value) : 0;

      var res = convertVisualAcuity({
        mode: state.mode,
        num: numEl ? parseNum(numEl.value) : 20,
        den: denEl ? parseNum(denEl.value) : 20,
        value: val,
        jaeger: jEl ? jEl.value : 'J1+',
        lang: activeLang
      });

      if (!res.valid) {
        if (outError) { outError.textContent = res.error; outError.hidden = false; }
        [outTenths, outFt, outM, outDec, outLog, outJ, outEtdrs, outMar].forEach(function (el) { if (el) el.textContent = '—'; });
        if (outBadge) { outBadge.textContent = en ? 'Check input' : 'Revisar'; outBadge.dataset.status = 'critical'; }
        state.copyText = '';
        renderTable(null);
        return;
      }

      if (outError) outError.hidden = true;
      if (outTenths) outTenths.textContent = res.tenths;
      outFt.textContent = res.snellenFt;
      if (outM) outM.textContent = res.snellenM;
      if (outDec) outDec.textContent = fmt(res.decimal, 2, activeLang);
      if (outLog) outLog.textContent = fmtSigned(res.logMAR, 2, '', activeLang);
      if (outJ) outJ.textContent = res.jaeger;
      if (outEtdrs) outEtdrs.textContent = res.etdrsLetters + (en ? ' letters' : ' letras');
      if (outMar) outMar.textContent = fmt(res.mar, 2, activeLang) + '′';
      if (outBadge) {
        outBadge.textContent = res.category.label;
        outBadge.dataset.status = res.category.status;
      }
      renderTable(res.logMAR);

      state.copyText = (en ? 'CalcFisio — Visual Acuity Conversion\n' : 'CalcFisio — Conversión de Agudeza Visual\n') +
        (en ? 'Tenths (x/10): ' : 'Décimas (x/10): ') + res.tenths + '\n' +
        'Snellen (ft): ' + res.snellenFt + '\n' +
        'Snellen (m): ' + res.snellenM + '\n' +
        'Decimal: ' + fmt(res.decimal, 2, activeLang) + '\n' +
        'LogMAR: ' + fmtSigned(res.logMAR, 2, '', activeLang) + '\n' +
        (en ? 'Jaeger (approx.): ' : 'Jaeger (aprox.): ') + res.jaeger + '\n' +
        'ETDRS: ' + res.etdrsLetters + (en ? ' letters' : ' letras');
    }

    modeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        setMode(b.dataset.vaMode);
        render();
      });
    });

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var den = b.dataset.vaPreset;
        setMode('snellen_ft');
        if (numEl) numEl.value = '20';
        if (denEl) denEl.value = den;
        render();
      });
    });

    tenthsPresetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        setMode('tenths');
        if (tenthsEl) tenthsEl.value = b.dataset.vaTenthsPreset;
        render();
      });
    });

    [numEl, denEl, tenthsEl, decEl, logEl, jEl].forEach(function (el) {
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', render);
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        utils.copyToClipboard(state.copyText, copyBtn);
      });
    }

    setMode('snellen_ft');
    render();
  }

  function mountCylinderTransposition() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var sphEl = document.getElementById('ct-sph');
    var cylEl = document.getElementById('ct-cyl');
    var axEl = document.getElementById('ct-axis');
    var swapBtn = document.getElementById('ct-swap');
    var copyBtn = document.getElementById('copy-result');
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-ct-preset]'));
    var outRx = document.getElementById('ct-out-rx');
    var outSe = document.getElementById('ct-out-se');
    var outOrient = document.getElementById('ct-out-orient');
    var outClass = document.getElementById('ct-out-class');
    var outSteps = document.getElementById('ct-steps');
    var svgWrap = document.getElementById('ct-svg-wrap');
    var errEl = document.getElementById('ct-error');

    if (!sphEl || !outRx) return;

    var latest = null;
    var copyText = '';

    function render() {
      var res = transposeCylinder({
        sphere: parseNum(sphEl.value),
        cylinder: parseNum(cylEl.value),
        axis: parseNum(axEl.value),
        lang: activeLang
      });
      latest = res;

      if (!res.valid) {
        if (errEl) { errEl.textContent = res.error; errEl.hidden = false; }
        outRx.textContent = '—';
        if (outSe) outSe.textContent = '—';
        copyText = '';
        return;
      }

      if (errEl) errEl.hidden = true;
      outRx.textContent = res.transposed.text;
      if (outSe) outSe.textContent = fmtSigned(res.sphericalEquivalent, 2, 'D', activeLang);
      if (outOrient) outOrient.textContent = res.orientationLabel;
      if (outClass) outClass.textContent = res.refractiveClass;
      if (outSteps) {
        outSteps.innerHTML = res.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('');
      }
      if (svgWrap) {
        svgWrap.innerHTML = buildOpticalCrossSvg(res, {
          dark: document.documentElement.dataset.theme === 'dark',
          lang: activeLang
        });
      }

      copyText = (en ? 'CalcFisio — Cylinder Transposition\n' : 'CalcFisio — Transposición de Cilindros\n') +
        (en ? 'Original Rx: ' : 'Receta original: ') + res.original.text + '\n' +
        (en ? 'Transposed Rx: ' : 'Receta transpuesta: ') + res.transposed.text + '\n' +
        (en ? 'Spherical Equivalent: ' : 'Equivalente esférico: ') + fmtSigned(res.sphericalEquivalent, 2, 'D', activeLang) + '\n' +
        res.refractiveClass + ' · ' + res.orientationLabel;
    }

    if (swapBtn) {
      swapBtn.addEventListener('click', function () {
        if (!latest || !latest.valid || latest.isSpherical) return;
        sphEl.value = utils.formatInputValue(latest.transposed.sphere, 2);
        cylEl.value = utils.formatInputValue(latest.transposed.cylinder, 2);
        axEl.value = String(latest.transposed.axis);
        render();
      });
    }

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var parts = b.dataset.ctPreset.split(',');
        sphEl.value = parts[0];
        cylEl.value = parts[1];
        axEl.value = parts[2];
        render();
      });
    });

    [sphEl, cylEl, axEl].forEach(function (el) {
      if (el) el.addEventListener('input', render);
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        utils.copyToClipboard(copyText, copyBtn);
      });
    }

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    render();
  }

  function mountVertexDistance() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var dirBtns = Array.prototype.slice.call(document.querySelectorAll('[data-vd-dir]'));
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-vd-preset]'));
    var sphEl = document.getElementById('vd-sph');
    var cylEl = document.getElementById('vd-cyl');
    var axEl = document.getElementById('vd-axis');
    var dOldEl = document.getElementById('vd-dold');
    var dNewEl = document.getElementById('vd-dnew');
    var outExact = document.getElementById('vd-out-exact');
    var outRounded = document.getElementById('vd-out-rounded');
    var outDiff = document.getElementById('vd-out-diff');
    var outFormula = document.getElementById('vd-formula');
    var outNote = document.getElementById('vd-note');
    var errEl = document.getElementById('vd-error');
    var copyBtn = document.getElementById('copy-result');

    if (!sphEl || !outExact) return;

    var copyText = '';

    dirBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dir = btn.dataset.vdDir;
        dirBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        if (dir === 'spec-to-cl') {
          dOldEl.value = '12';
          dNewEl.value = '0';
        } else if (dir === 'cl-to-spec') {
          dOldEl.value = '0';
          dNewEl.value = '12';
        }
        render();
      });
    });

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.vdPreset.split(',');
        sphEl.value = p[0];
        cylEl.value = p[1];
        axEl.value = p[2];
        render();
      });
    });

    function render() {
      var res = computeVertexDistance({
        sphere: parseNum(sphEl.value),
        cylinder: parseNum(cylEl.value) || 0,
        axis: parseNum(axEl.value) || 180,
        distanceOldMm: parseNum(dOldEl.value),
        distanceNewMm: parseNum(dNewEl.value),
        lang: activeLang
      });

      if (!res.valid) {
        if (errEl) { errEl.textContent = res.error; errEl.hidden = false; }
        outExact.textContent = '—';
        if (outRounded) outRounded.textContent = '—';
        copyText = '';
        return;
      }

      if (errEl) errEl.hidden = true;
      outExact.textContent = res.exactText;
      if (outRounded) outRounded.textContent = res.roundedText;
      if (outDiff) outDiff.textContent = fmtSigned(res.diffSphere, 2, 'D', activeLang);
      if (outNote) {
        outNote.textContent = res.note;
        outNote.className = res.clinicallySignificant ? 'clinical-note clinical-note--warning' : 'clinical-note';
      }
      if (outFormula) {
        var lines = [
          'M1: ' + fmtSigned(res.m1Old, 2, '', activeLang) + ' / (1 − ' + fmt(res.deltaM, 3, activeLang) + ' × ' + fmtSigned(res.m1Old, 2, '', activeLang) + ') = ' + fmtSigned(res.m1New, 2, 'D', activeLang)
        ];
        if (Math.abs(res.newCylinder) > 0.005) {
          lines.push('M2: ' + fmtSigned(res.m2Old, 2, '', activeLang) + ' / (1 − ' + fmt(res.deltaM, 3, activeLang) + ' × ' + fmtSigned(res.m2Old, 2, '', activeLang) + ') = ' + fmtSigned(res.m2New, 2, 'D', activeLang));
        }
        outFormula.style.whiteSpace = 'pre-line';
        outFormula.textContent = lines.join('\n');
      }

      copyText = (en ? 'CalcFisio — Vertex Distance Conversion\n' : 'CalcFisio — Conversión por Distancia al Vértice\n') +
        'd1 → d2: ' + dOldEl.value + ' mm → ' + dNewEl.value + ' mm\n' +
        (en ? 'Exact: ' : 'Exacta: ') + res.exactText + '\n' +
        (en ? 'Commercial (0.25 D): ' : 'Comercial (0,25 D): ') + res.roundedText;
    }

    [sphEl, cylEl, axEl, dOldEl, dNewEl].forEach(function (el) {
      if (el) el.addEventListener('input', render);
    });
    if (copyBtn) copyBtn.addEventListener('click', function () { utils.copyToClipboard(copyText, copyBtn); });

    render();
  }

  function autoMount() {
    if (typeof document === 'undefined' || !document.body) return;
    var id = document.body.dataset.calcId;
    if (id === 'visual-acuity') mountVisualAcuity();
    else if (id === 'cylinder-transposition') mountCylinderTransposition();
    else if (id === 'vertex-distance') mountVertexDistance();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  return {
    JAEGER_TABLE: JAEGER_TABLE,
    VA_REFERENCE_TABLE: VA_REFERENCE_TABLE,
    formatTenths: formatTenths,
    convertVisualAcuity: convertVisualAcuity,
    transposeCylinder: transposeCylinder,
    buildOpticalCrossSvg: buildOpticalCrossSvg,
    computeVertexDistance: computeVertexDistance
  };
});
