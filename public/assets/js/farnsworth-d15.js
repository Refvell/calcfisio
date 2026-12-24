/**
 * CalcFisio — Calculadora de la Prueba de Farnsworth D-15 / Lanthony D-15 (desaturado)
 * Puntuación cuantitativa según Vingrys y King-Smith (IOVS, 1988) y gráfico SVG polar.
 * 100 % JavaScript puro compatible con navegador y pruebas en Node.js (node:vm).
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
    root.CalcFisioFarnsworth = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (utils) {
  'use strict';

  var PERFECT_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

  // Coordenadas CIE 1976 L*u*v* publicadas por Vingrys y King-Smith (1988), Apéndice 2.
  // Checksum estándar: Σu* = 41.26, Σv* = -4.92
  // Checksum Lanthony: Σu* = 26.86, Σv* = -38.69
  var TESTS = {
    standard: {
      id: 'standard',
      name: 'Farnsworth D-15 (Saturado)',
      shortName: 'Farnsworth D-15',
      r2: 9.234669,
      idealTcds: 164.5,
      coords: [
        [-21.54, -38.39], // 0: Ficha piloto (P)
        [-23.26, -25.56], // 1
        [-22.41, -15.53], // 2
        [-23.11, -7.45],  // 3
        [-22.45, 1.10],   // 4
        [-21.67, 7.35],   // 5
        [-14.08, 18.74],  // 6
        [-2.72, 28.13],   // 7
        [14.84, 31.13],   // 8
        [23.87, 26.35],   // 9
        [31.82, 14.76],   // 10
        [31.42, 6.99],    // 11
        [29.79, 0.10],    // 12
        [26.64, -9.38],   // 13
        [22.92, -18.65],  // 14
        [11.20, -24.61]   // 15
      ],
      colors: [
        '#3B79B4', // P
        '#3583B4', '#3B84A7', '#39859C', '#3B8690', '#3F8782',
        '#588473', '#6C8164', '#837B5D', '#907660', '#9E6E6F',
        '#9F6D7C', '#9C6D89', '#927099', '#8F6FA4', '#8073B2'
      ]
    },
    desaturated: {
      id: 'desaturated',
      name: 'Lanthony D-15 (Desaturado)',
      shortName: 'Lanthony D-15',
      r2: 5.121259,
      idealTcds: 87.6,
      coords: [
        [-4.77, -16.63],  // 0: Ficha piloto (P)
        [-8.63, -14.65],  // 1
        [-12.08, -11.94], // 2
        [-12.86, -6.74],  // 3
        [-12.26, -2.67],  // 4
        [-11.18, 2.01],   // 5
        [-7.02, 9.12],    // 6
        [1.30, 15.78],    // 7
        [9.90, 16.46],    // 8
        [15.03, 12.05],   // 9
        [15.48, 2.56],    // 10
        [14.76, -2.24],   // 11
        [13.56, -5.04],   // 12
        [11.06, -9.17],   // 13
        [8.95, -12.39],   // 14
        [5.62, -15.20]    // 15
      ],
      colors: [
        '#8EB1CC', // P desaturado (Lanthony 8/2 aprox.)
        '#8BB7CE', '#8FB8C8', '#8EB8C1', '#8FB9BC', '#92B9B6',
        '#9EB8AE', '#A9B6A6', '#B5B3A2', '#BCB0A4', '#C4ACAB',
        '#C5ABB3', '#C3ABBA', '#BDADC3', '#BBACC9', '#B3AED0'
      ]
    }
  };

  // Presets didácticos verificados matemáticamente con el algoritmo Vingrys & King-Smith (1988)
  var PRESETS = {
    normal: {
      label: 'Normal',
      order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
    },
    protan: {
      label: 'Protán',
      order: [1, 15, 14, 2, 13, 12, 3, 4, 11, 10, 5, 6, 9, 7, 8]
    },
    deutan: {
      label: 'Deután',
      order: [1, 2, 15, 3, 14, 4, 13, 12, 5, 11, 6, 10, 7, 9, 8]
    },
    tritan: {
      label: 'Tritán',
      order: [1, 2, 3, 4, 5, 6, 7, 15, 8, 14, 9, 13, 10, 12, 11]
    },
    difuso: {
      label: 'Difuso',
      order: [15, 7, 2, 11, 4, 14, 9, 1, 13, 6, 12, 3, 10, 5, 8]
    }
  };

  // Geometría clásica de la hoja Farnsworth D-15 (base 0..300 reescalada a viewBox 420x420)
  var RAW_CLASSIC_POINTS = [
    [22, 125],  // P
    [44, 82],   // 1
    [76, 50],   // 2
    [118, 28],  // 3
    [150, 28],  // 4
    [193, 28],  // 5
    [246, 50],  // 6
    [278, 92],  // 7
    [289, 167], // 8
    [278, 230], // 9
    [246, 263], // 10
    [204, 284], // 11
    [172, 284], // 12
    [118, 274], // 13
    [86, 252],  // 14
    [44, 209]   // 15
  ];

  function mapClassicPoint(pt) {
    // Escala centrada dentro de 420x420 con margen suficiente para etiquetas numéricas
    var scale = 1.12;
    var offsetX = 210 - 155.5 * scale;
    var offsetY = 210 - 156 * scale;
    return [offsetX + pt[0] * scale, offsetY + pt[1] * scale];
  }

  var CLASSIC_POSITIONS = RAW_CLASSIC_POINTS.map(mapClassicPoint);

  function isEn(lang) {
    if (lang === 'en') return true;
    if (lang === 'es') return false;
    return utils && typeof utils.getLang === 'function' ? utils.getLang() === 'en' : false;
  }

  function fmtNum(val, decimals, lang) {
    var activeLang = isEn(lang) ? 'en' : 'es';
    if (utils && typeof utils.formatNumber === 'function') {
      return utils.formatNumber(val, decimals, activeLang);
    }
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    var fixed = val.toFixed(decimals);
    return activeLang === 'en' ? fixed : fixed.replace('.', ',');
  }

  function getTestDisplayName(test, lang) {
    if (!isEn(lang)) return test.name;
    return test.id === 'desaturated' ? 'Lanthony D-15 (Desaturated)' : 'Farnsworth D-15 (Saturated)';
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCapColor(capNum, testType) {
    var cfg = TESTS[testType] || TESTS.standard;
    return cfg.colors[capNum] || cfg.colors[0];
  }

  /**
   * Parsea un texto con la secuencia de fichas (admite comas, espacios, guiones, etc.).
   * Ignora una ficha piloto inicial "P" o "0" si el usuario la pega.
   */
  function parseSequenceText(text) {
    var raw = String(text || '').trim();
    if (!raw) return { tokens: [], values: [], invalidTokens: [] };

    var parts = raw.split(/[\s,;\-|/]+/).filter(Boolean);
    if (parts.length > 0 && /^(p|piloto|pilot|ref|referencia|reference|0)$/i.test(parts[0])) {
      parts = parts.slice(1);
    }

    var values = [];
    var invalidTokens = [];

    for (var i = 0; i < parts.length; i++) {
      var tok = parts[i];
      if (!/^\d+$/.test(tok)) {
        invalidTokens.push(tok);
        continue;
      }
      var num = Number(tok);
      if (num < 1 || num > 15) {
        invalidTokens.push(tok);
      } else {
        values.push(num);
      }
    }

    return { tokens: parts, values: values, invalidTokens: invalidTokens };
  }

  /**
   * Valida que el orden tenga exactamente 15 enteros del 1 al 15 sin repetidos ni faltantes.
   */
  function validateOrder(order, invalidTokens) {
    var list = Array.isArray(order) ? order : [];
    var counts = {};
    var i;
    var badTokens = Array.isArray(invalidTokens) ? invalidTokens.slice() : [];

    for (i = 0; i < list.length; i++) {
      var v = list[i];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 15) {
        badTokens.push(String(v));
      } else {
        counts[v] = (counts[v] || 0) + 1;
      }
    }

    var duplicates = [];
    var missing = [];
    for (i = 1; i <= 15; i++) {
      if (!counts[i]) {
        missing.push(i);
      } else if (counts[i] > 1) {
        duplicates.push(i);
      }
    }

    var valid = list.length === 15 && duplicates.length === 0 && missing.length === 0 && badTokens.length === 0;
    return {
      valid: valid,
      duplicates: duplicates,
      missing: missing,
      invalidTokens: badTokens,
      length: list.length
    };
  }

  /**
   * Clasifica el patrón cromático a partir de las métricas de Vingrys y King-Smith (1988).
   */
  function classifyResult(angle, cIndex, sIndex, majorCrossings, minorTranspositions, lang) {
    var en = isEn(lang);
    if (cIndex <= 1.005 && majorCrossings === 0 && minorTranspositions === 0) {
      return {
        label: en ? 'Normal color vision (perfect order)' : 'Visión cromática normal (orden perfecto)',
        status: 'normal',
        type: 'normal',
        note: en
          ? 'All 15 caps are arranged in the ideal sequence with no crossings or transpositions. In standard clinical testing this is considered normal.'
          : 'Todos los discos se encuentran en la secuencia ideal sin cruces ni transposiciones. En la prueba clínica estándar se considera un resultado normal.'
      };
    }

    if (majorCrossings < 2 && cIndex <= 1.78) {
      if (majorCrossings === 0 && cIndex <= 1.40) {
        return {
          label: en ? 'Normal (with minor transposition)' : 'Normal (con transposición menor)',
          status: 'normal',
          type: 'normal-minor',
          note: en
            ? 'Only minor swaps between adjacent caps are seen (no diametral crossings). By Farnsworth criteria this usually represents normal vision or a very mild anomaly.'
            : 'Solo se observan intercambios leves entre fichas vecinas (sin cruces diametrales). Según el criterio de Farnsworth, suele corresponder a visión normal o anomalía muy leve.'
        };
      }
      return {
        label: en ? 'Borderline / mild deficit' : 'Resultado límite / alteración leve',
        status: 'low',
        type: 'borderline',
        note: en
          ? 'Fewer than 2 major crossings with a C-index ≤ 1.78. Consider repeating the test or complementing with more sensitive tests (e.g., Lanthony desaturated or anomaloscope).'
          : 'El patrón presenta menos de 2 cruces mayores y un C-index ≤ 1,78. Se recomienda repetir la evaluación o complementar con pruebas más sensibles (por ejemplo, Lanthony desaturado o anomaloscopio).'
      };
    }

    var severity = cIndex > 2.50
      ? (en ? 'marked / severe' : 'marcado / severo')
      : (en ? 'moderate' : 'moderado');
    var severityStatus = cIndex > 2.50 ? 'critical' : 'high';

    if (sIndex < 1.80) {
      return {
        label: en ? 'Diffuse / non-selective deficit (' + severity + ')' : 'Alteración difusa / no selectiva (' + severity + ')',
        status: severityStatus,
        type: 'diffuse',
        note: en
          ? 'Elevated C-index with a low S-index (< 1.80), indicating scattered errors without a single clear axis (anarchic or mixed pattern, sometimes seen in acquired disorders).'
          : 'El C-index está elevado con un S-index bajo (< 1,80), lo que indica errores dispersos sin una orientación única clara (patrón anárquico o mixto, a veces observado en alteraciones adquiridas).'
      };
    }

    if (angle > 0.7 && angle <= 25) {
      return {
        label: en ? 'Protan axis pattern (' + severity + ')' : 'Patrón en eje Protán (' + severity + ')',
        status: severityStatus,
        type: 'protan',
        note: en
          ? 'Major crossings align with the Protan axis (+0.7° to +25°, typical of L-cone / red-green deficiency). The elevated S-index confirms high error polarity.'
          : 'Los cruces mayores siguen una dirección compatible con el eje Protán (+0,7° a +25°, típico de deficiencia de conos L / rojo-verde). El S-index elevado confirma alta polaridad de los errores.'
      };
    }

    if (angle >= -25 && angle <= 0.7) {
      return {
        label: en ? 'Deutan axis pattern (' + severity + ')' : 'Patrón en eje Deután (' + severity + ')',
        status: severityStatus,
        type: 'deutan',
        note: en
          ? 'Major crossings align with the Deutan axis (−25° to +0.7°, typical of M-cone / red-green deficiency). The elevated S-index reflects errors oriented along a defined axis.'
          : 'Los cruces mayores siguen una dirección compatible con el eje Deután (−25° a +0,7°, típico de deficiencia de conos M / rojo-verde). El S-index elevado refleja errores orientados en un eje definido.'
      };
    }

    if (Math.abs(angle) >= 65) {
      return {
        label: en ? 'Tritan axis pattern (' + severity + ')' : 'Patrón en eje Tritán (' + severity + ')',
        status: severityStatus,
        type: 'tritan',
        note: en
          ? 'Major crossings align near vertical (±65° to ±90°), consistent with the Tritan axis (blue-yellow, S-cones). Seen in rare congenital defects or acquired retinal/optic nerve disease.'
          : 'Los cruces mayores se orientan cerca de la vertical (±65° a ±90°), compatibles con el eje Tritán (azul-amarillo, conos S). Puede verse en defectos congénitos raros o alteraciones retinianas/ópticas adquiridas.'
      };
    }

    return {
      label: en ? 'Non-specific color defect (' + severity + ')' : 'Defecto cromático inespecífico (' + severity + ')',
      status: severityStatus,
      type: 'nonspecific',
      note: en
        ? 'Significant crossings fall along an oblique angle outside the classic Protan, Deutan, or Tritan ranges. Correlate visually with the polar plot and other clinical tests.'
        : 'Se registran cruces significativos con un ángulo oblicuo fuera de los rangos clásicos Protán, Deután o Tritán. Conviene correlacionar visualmente con el diagrama polar y otras pruebas clínicas.'
    };
  }

  /**
   * Calcula la puntuación estilo Farnsworth-Munsell 100-Hue para la secuencia D-15.
   * En orden perfecto (1..15) el resultado es 0.
   */
  function computeFm100StyleTes(order) {
    var seq = [0].concat(order);
    var total = 0;
    for (var i = 1; i <= 15; i++) {
      var prev = seq[i - 1];
      var curr = seq[i];
      var stepScore;
      if (i < 15) {
        var next = seq[i + 1];
        stepScore = Math.abs(curr - prev) + Math.abs(next - curr) - 2;
      } else {
        stepScore = 2 * Math.abs(curr - prev) - 2;
      }
      total += Math.max(0, stepScore);
    }
    return total;
  }

  /**
   * Ejecuta el análisis cuantitativo completo (Vingrys y King-Smith, 1988).
   */
  function analyzeFarnsworthD15(order, testType, lang) {
    var en = isEn(lang);
    var validation = validateOrder(order);
    if (!validation.valid) {
      return { valid: false, validation: validation };
    }

    var test = TESTS[testType] || TESTS.standard;
    var coords = test.coords;
    var seq = [0].concat(order);

    var u2 = 0;
    var v2 = 0;
    var uv = 0;
    var tcds = 0;
    var majorCrossings = 0;
    var minorTranspositions = 0;
    var edges = [];

    for (var k = 0; k < 15; k++) {
      var from = seq[k];
      var to = seq[k + 1];
      var du = coords[to][0] - coords[from][0];
      var dv = coords[to][1] - coords[from][1];
      var span = Math.abs(to - from);
      var dist = Math.hypot(du, dv);

      u2 += du * du;
      v2 += dv * dv;
      uv += du * dv;
      tcds += dist;

      var kind = 'normal';
      if (span >= 4) {
        majorCrossings += 1;
        kind = 'crossing';
      } else if (span >= 2) {
        minorTranspositions += 1;
        kind = 'minor';
      }

      edges.push({ from: from, to: to, span: span, dist: dist, kind: kind });
    }

    var d = u2 - v2;
    var a0 = d === 0 ? Math.PI / 4 : Math.atan((2 * uv) / d) / 2;
    var i0 = u2 * Math.sin(a0) * Math.sin(a0) + v2 * Math.cos(a0) * Math.cos(a0) - 2 * uv * Math.sin(a0) * Math.cos(a0);
    var a1 = a0 < 0 ? a0 + Math.PI / 2 : a0 - Math.PI / 2;
    var i1 = u2 * Math.sin(a1) * Math.sin(a1) + v2 * Math.cos(a1) * Math.cos(a1) - 2 * uv * Math.sin(a1) * Math.cos(a1);

    if (i1 > i0) {
      var tmpA = a0; a0 = a1; a1 = tmpA;
      var tmpI = i0; i0 = i1; i1 = tmpI;
    }

    var majorRadius = Math.sqrt(Math.max(0, i0) / 15);
    var minorRadius = Math.sqrt(Math.max(0, i1) / 15);
    var tes = Math.sqrt(majorRadius * majorRadius + minorRadius * minorRadius);
    var angle = a1 * (180 / Math.PI);
    var cIndex = majorRadius / test.r2;
    var sIndex = minorRadius > 0 ? majorRadius / minorRadius : 0;
    var cci = tcds / test.idealTcds;
    var fm100Tes = computeFm100StyleTes(order);
    var classification = classifyResult(angle, cIndex, sIndex, majorCrossings, minorTranspositions, en ? 'en' : 'es');

    return {
      valid: true,
      validation: validation,
      testType: test.id,
      testName: getTestDisplayName(test, en ? 'en' : 'es'),
      order: order.slice(),
      seq: seq,
      angle: angle,
      majorRadius: majorRadius,
      minorRadius: minorRadius,
      tes: tes,
      tcds: tcds,
      cci: cci,
      cIndex: cIndex,
      sIndex: sIndex,
      majorCrossings: majorCrossings,
      minorTranspositions: minorTranspositions,
      fm100Tes: fm100Tes,
      edges: edges,
      classification: classification
    };
  }

  /**
   * Genera el gráfico vectorial SVG polar (modo clásico Farnsworth o plano CIELUV u*v*).
   * Cuando options.standalone === true, incluye encabezado, fondo blanco y métricas para descarga.
   */
  function buildFarnsworthSvg(order, analysis, options) {
    var opts = options || {};
    var en = isEn(opts.lang);
    var activeLang = en ? 'en' : 'es';
    var view = opts.view === 'cieluv' ? 'cieluv' : 'classic';
    var testType = opts.testType === 'desaturated' ? 'desaturated' : 'standard';
    var standalone = Boolean(opts.standalone);
    var isDark = !standalone && Boolean(opts.dark);
    var test = TESTS[testType];
    var displayName = getTestDisplayName(test, activeLang);
    var eyeLabel = opts.eyeLabel || 'OD';

    var palette = standalone || !isDark
      ? {
          bg: '#ffffff',
          ring: '#cbd5e1',
          grid: '#e2e8f0',
          axis: '#94a3b8',
          text: '#1e293b',
          muted: '#64748b',
          path: '#0f172a',
          crossing: '#ea580c',
          minor: '#0284c7',
          protan: '#dc2626',
          deutan: '#16a34a',
          tritan: '#2563eb',
          nodeStroke: '#0f172a',
          vector: '#0f766e'
        }
      : {
          bg: '#161e29',
          ring: '#334155',
          grid: '#243041',
          axis: '#475569',
          text: '#e2e8f0',
          muted: '#94a3b8',
          path: '#e2e8f0',
          crossing: '#fb923c',
          minor: '#38bdf8',
          protan: '#f87171',
          deutan: '#4ade80',
          tritan: '#60a5fa',
          nodeStroke: '#f8fafc',
          vector: '#2dd4bf'
        };

    var parts = [];
    var headerOffset = standalone ? 66 : 0;
    var footerOffset = standalone ? 52 : 0;
    var totalHeight = 420 + headerOffset + footerOffset;

    parts.push(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 ' + totalHeight + '" ' +
      'role="img" aria-label="' + escapeXml((en ? 'Polar chart of the ' : 'Gráfico polar de la prueba ') + test.shortName) + '" ' +
      'style="font-family: Inter, system-ui, -apple-system, sans-serif;">'
    );

    if (standalone) {
      parts.push('<rect x="0" y="0" width="420" height="' + totalHeight + '" fill="#ffffff" />');
      parts.push(
        '<text x="20" y="26" font-size="14" font-weight="700" fill="#0f172a">CalcFisio — ' +
        escapeXml(displayName) + '</text>'
      );
      parts.push(
        '<text x="20" y="45" font-size="11" fill="#475569">' + (en ? 'Eye: ' : 'Ojo: ') + escapeXml(eyeLabel) +
        (en ? ' · Sequence: P, ' : ' · Secuencia: P, ') + order.join(', ') + '</text>'
      );
      parts.push('<line x1="20" y1="56" x2="400" y2="56" stroke="#e2e8f0" stroke-width="1" />');
    }

    parts.push('<defs>');
    parts.push(
      '<marker id="d15-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto">' +
      '<path d="M 0 1 L 7 4 L 0 7 z" fill="' + palette.crossing + '" /></marker>'
    );
    parts.push('</defs>');

    parts.push('<g transform="translate(0,' + headerOffset + ')">');

    if (view === 'classic') {
      // Anillo guía sutil conectando el orden ideal P -> 1 -> ... -> 15
      var ringPts = CLASSIC_POSITIONS.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
      parts.push(
        '<polygon points="' + ringPts + '" fill="none" stroke="' + palette.ring +
        '" stroke-width="1.2" stroke-dasharray="2 3" opacity="0.7" />'
      );

      // Líneas de confusión clásicas de Farnsworth / Török
      var protanA = mapClassicPoint([96, 20]);
      var protanB = mapClassicPoint([146, 276]);
      var deutanA = mapClassicPoint([142, 16]);
      var deutanB = mapClassicPoint([102, 290]);
      var tritanA = mapClassicPoint([52, 212]);
      var tritanB = mapClassicPoint([296, 128]);

      parts.push(
        '<line x1="' + protanA[0].toFixed(1) + '" y1="' + protanA[1].toFixed(1) +
        '" x2="' + protanB[0].toFixed(1) + '" y2="' + protanB[1].toFixed(1) +
        '" stroke="' + palette.protan + '" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.75" />'
      );
      parts.push(
        '<line x1="' + deutanA[0].toFixed(1) + '" y1="' + deutanA[1].toFixed(1) +
        '" x2="' + deutanB[0].toFixed(1) + '" y2="' + deutanB[1].toFixed(1) +
        '" stroke="' + palette.deutan + '" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.75" />'
      );
      parts.push(
        '<line x1="' + tritanA[0].toFixed(1) + '" y1="' + tritanA[1].toFixed(1) +
        '" x2="' + tritanB[0].toFixed(1) + '" y2="' + tritanB[1].toFixed(1) +
        '" stroke="' + palette.tritan + '" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.75" />'
      );

      // Etiquetas de los tres ejes de confusión
      var lp = mapClassicPoint([100, 108]);
      var ld = mapClassicPoint([148, 108]);
      var lt = mapClassicPoint([218, 162]);
      parts.push(
        '<text x="' + lp[0].toFixed(1) + '" y="' + lp[1].toFixed(1) +
        '" font-size="10.5" font-weight="700" fill="' + palette.protan + '" text-anchor="end">' + (en ? 'Protan' : 'Protán') + '</text>'
      );
      parts.push(
        '<text x="' + ld[0].toFixed(1) + '" y="' + ld[1].toFixed(1) +
        '" font-size="10.5" font-weight="700" fill="' + palette.deutan + '" text-anchor="start">' + (en ? 'Deutan' : 'Deután') + '</text>'
      );
      parts.push(
        '<text x="' + lt[0].toFixed(1) + '" y="' + lt[1].toFixed(1) +
        '" font-size="10.5" font-weight="700" fill="' + palette.tritan + '" text-anchor="middle" ' +
        'transform="rotate(-19 ' + lt[0].toFixed(1) + ' ' + lt[1].toFixed(1) + ')">' + (en ? 'Tritan' : 'Tritán') + '</text>'
      );

      // Trayectoria del usuario
      if (analysis && analysis.valid) {
        analysis.edges.forEach(function (edge) {
          var p1 = CLASSIC_POSITIONS[edge.from];
          var p2 = CLASSIC_POSITIONS[edge.to];
          var strokeColor = edge.kind === 'crossing'
            ? palette.crossing
            : (edge.kind === 'minor' ? palette.minor : palette.path);
          var strokeWidth = edge.kind === 'crossing' ? 2.4 : 2.1;
          var extra = edge.kind === 'crossing'
            ? ' marker-end="url(#d15-arrow)"'
            : '';
          parts.push(
            '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) +
            '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) +
            '" stroke="' + strokeColor + '" stroke-width="' + strokeWidth +
            '" stroke-linecap="round" opacity="0.92"' + extra + ' />'
          );
        });
      }

      // Nodos de color (P y 1..15) + etiquetas radiales
      var cx = 210;
      var cy = 210;
      for (var idx = 0; idx <= 15; idx++) {
        var pt = CLASSIC_POSITIONS[idx];
        var dx = pt[0] - cx;
        var dy = pt[1] - cy;
        var len = Math.hypot(dx, dy) || 1;
        var lx = pt[0] + (dx / len) * (idx === 0 ? 25 : 21);
        var ly = pt[1] + (dy / len) * (idx === 0 ? 25 : 21);
        var r = idx === 0 ? 10 : 8.5;
        var label = idx === 0 ? 'P' : String(idx);

        parts.push(
          '<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="' + r +
          '" fill="' + test.colors[idx] + '" stroke="' + (idx === 0 ? palette.nodeStroke : palette.bg) +
          '" stroke-width="' + (idx === 0 ? '2.4' : '1.6') + '" />'
        );
        parts.push(
          '<text x="' + lx.toFixed(1) + '" y="' + (ly + 4).toFixed(1) +
          '" font-size="' + (idx === 0 ? '12' : '11') + '" font-weight="' + (idx === 0 ? '800' : '600') +
          '" fill="' + palette.text + '" text-anchor="middle">' + label + '</text>'
        );
      }
    } else {
      // Vista plano CIE 1976 L*u*v* (coordenadas reales de Vingrys y King-Smith, 1988)
      var limit = testType === 'desaturated' ? 22 : 44;
      var scaleUv = 175 / limit;
      var mapU = function (u) { return 210 + u * scaleUv; };
      var mapV = function (v) { return 210 - v * scaleUv; };

      // Rejilla y ejes u*, v*
      var step = testType === 'desaturated' ? 10 : 20;
      for (var g = -limit; g <= limit; g += step) {
        if (Math.abs(g) > limit || g === 0) continue;
        parts.push(
          '<line x1="' + mapU(g).toFixed(1) + '" y1="30" x2="' + mapU(g).toFixed(1) +
          '" y2="390" stroke="' + palette.grid + '" stroke-width="1" />'
        );
        parts.push(
          '<line x1="30" y1="' + mapV(g).toFixed(1) + '" x2="390" y2="' + mapV(g).toFixed(1) +
          '" stroke="' + palette.grid + '" stroke-width="1" />'
        );
      }
      parts.push('<line x1="30" y1="210" x2="390" y2="210" stroke="' + palette.axis + '" stroke-width="1.2" />');
      parts.push('<line x1="210" y1="30" x2="210" y2="390" stroke="' + palette.axis + '" stroke-width="1.2" />');
      parts.push('<text x="394" y="214" font-size="11" font-weight="600" fill="' + palette.muted + '">u*</text>');
      parts.push('<text x="210" y="21" font-size="11" font-weight="600" fill="' + palette.muted + '" text-anchor="middle">v*</text>');

      // Ejes de confusión teóricos por el origen (+5° Protán, -12° Deután, -85° Tritán)
      var drawAxisLine = function (deg, color, lbl, labelPos) {
        var rad = deg * (Math.PI / 180);
        var radLen = 172;
        var x1 = 210 - Math.cos(rad) * radLen;
        var y1 = 210 + Math.sin(rad) * radLen;
        var x2 = 210 + Math.cos(rad) * radLen;
        var y2 = 210 - Math.sin(rad) * radLen;
        parts.push(
          '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) +
          '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) +
          '" stroke="' + color + '" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.65" />'
        );
        var tx, ty, anchor;
        if (labelPos === 'bottom') {
          tx = x2 + 6;
          ty = y2 + 2;
          anchor = 'start';
        } else if (labelPos === 'left-below') {
          tx = 32;
          ty = y1 + 14;
          anchor = 'start';
        } else {
          tx = 32;
          ty = y1 - 6;
          anchor = 'start';
        }
        parts.push(
          '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) +
          '" font-size="9.5" font-weight="700" fill="' + color +
          '" text-anchor="' + anchor + '">' + lbl + '</text>'
        );
      };
      drawAxisLine(5, palette.protan, en ? 'Protan (+5°)' : 'Protán (+5°)', 'left-below');
      drawAxisLine(-12, palette.deutan, en ? 'Deutan (−12°)' : 'Deután (−12°)', 'left-above');
      drawAxisLine(-85, palette.tritan, en ? 'Tritan (−85°)' : 'Tritán (−85°)', 'bottom');

      // Eje principal de confusión calculado (si hay error apreciable)
      if (analysis && analysis.valid && analysis.cIndex > 1.4) {
        var angRad = analysis.angle * (Math.PI / 180);
        var vecLen = Math.min(165, Math.max(45, (analysis.majorRadius / (testType === 'desaturated' ? 24 : 45)) * 165));
        var vx1 = 210 - Math.cos(angRad) * vecLen;
        var vy1 = 210 + Math.sin(angRad) * vecLen;
        var vx2 = 210 + Math.cos(angRad) * vecLen;
        var vy2 = 210 - Math.sin(angRad) * vecLen;
        parts.push(
          '<line x1="' + vx1.toFixed(1) + '" y1="' + vy1.toFixed(1) +
          '" x2="' + vx2.toFixed(1) + '" y2="' + vy2.toFixed(1) +
          '" stroke="' + palette.vector + '" stroke-width="3" opacity="0.45" stroke-linecap="round" />'
        );
      }

      // Trayectoria del paciente en u*v*
      if (analysis && analysis.valid) {
        analysis.edges.forEach(function (edge) {
          var p1 = test.coords[edge.from];
          var p2 = test.coords[edge.to];
          var color = edge.kind === 'crossing'
            ? palette.crossing
            : (edge.kind === 'minor' ? palette.minor : palette.path);
          parts.push(
            '<line x1="' + mapU(p1[0]).toFixed(1) + '" y1="' + mapV(p1[1]).toFixed(1) +
            '" x2="' + mapU(p2[0]).toFixed(1) + '" y2="' + mapV(p2[1]).toFixed(1) +
            '" stroke="' + color + '" stroke-width="' + (edge.kind === 'crossing' ? 2.2 : 1.9) +
            '" stroke-linecap="round" opacity="0.92" />'
          );
        });
      }

      // Puntos en sus coordenadas CIELUV
      for (var j = 0; j <= 15; j++) {
        var c = test.coords[j];
        var px = mapU(c[0]);
        var py = mapV(c[1]);
        var rUv = j === 0 ? 8.5 : 7;
        parts.push(
          '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + rUv +
          '" fill="' + test.colors[j] + '" stroke="' + (j === 0 ? palette.nodeStroke : palette.bg) +
          '" stroke-width="' + (j === 0 ? '2' : '1.4') + '" />'
        );
        var distFromOrigin = Math.hypot(c[0], c[1]) || 1;
        var labelX = px + (c[0] / distFromOrigin) * 14;
        var labelY = py - (c[1] / distFromOrigin) * 14 + 3.5;
        parts.push(
          '<text x="' + labelX.toFixed(1) + '" y="' + labelY.toFixed(1) +
          '" font-size="10" font-weight="600" fill="' + palette.text +
          '" text-anchor="middle">' + (j === 0 ? 'P' : j) + '</text>'
        );
      }
    }

    parts.push('</g>');

    if (standalone && analysis && analysis.valid) {
      var fy = 420 + headerOffset;
      parts.push('<line x1="20" y1="' + (fy + 4) + '" x2="400" y2="' + (fy + 4) + '" stroke="#e2e8f0" stroke-width="1" />');
      parts.push(
        '<text x="20" y="' + (fy + 22) + '" font-size="11.5" font-weight="700" fill="#0f172a">' +
        escapeXml(analysis.classification.label) + '</text>'
      );
      parts.push(
        '<text x="20" y="' + (fy + 39) + '" font-size="10.5" fill="#475569">' +
        (en ? 'Angle: ' : 'Ángulo: ') + (analysis.angle >= 0 ? '+' : '') + fmtNum(analysis.angle, 1, activeLang) + '° · ' +
        'C-index: ' + fmtNum(analysis.cIndex, 2, activeLang) + ' · ' +
        'S-index: ' + fmtNum(analysis.sIndex, 2, activeLang) + ' · ' +
        'TES: ' + fmtNum(analysis.tes, 1, activeLang) + ' · ' +
        (en ? 'Crossings: ' : 'Cruces: ') + analysis.majorCrossings + '</text>'
      );
    }

    parts.push('</svg>');
    return parts.join('');
  }

  // ---------- Enlace con el DOM ----------
  function mountUI() {
    var en = isEn();
    var activeLang = en ? 'en' : 'es';
    var slotsContainer = document.getElementById('d15-slots');
    var seqInput = document.getElementById('d15-sequence-input');
    var applySeqBtn = document.getElementById('d15-apply-seq');
    var validationBar = document.getElementById('d15-validation-bar');
    var validationText = document.getElementById('d15-validation-text');
    var svgWrap = document.getElementById('d15-svg-wrap');
    var fm100Toggle = document.getElementById('d15-fm100-toggle');
    var resetBtn = document.getElementById('d15-reset');
    var shuffleBtn = document.getElementById('d15-shuffle');
    var downloadBtn = document.getElementById('d15-download-svg');
    var copyBtn = document.getElementById('d15-copy-report');

    var testTypeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-d15-test]'));
    var eyeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-d15-eye]'));
    var viewBtns = Array.prototype.slice.call(document.querySelectorAll('[data-d15-view]'));
    var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-d15-preset]'));

    var elClassLabel = document.getElementById('d15-class-label');
    var elStatusBadge = document.getElementById('d15-status-badge');
    var elAngle = document.getElementById('d15-angle');
    var elCIndex = document.getElementById('d15-c-index');
    var elSIndex = document.getElementById('d15-s-index');
    var elTes = document.getElementById('d15-tes');
    var elCrossings = document.getElementById('d15-crossings');
    var elCci = document.getElementById('d15-cci');
    var elFm100Card = document.getElementById('d15-fm100-card');
    var elFm100Val = document.getElementById('d15-fm100-val');
    var elNote = document.getElementById('d15-clinical-note');
    var elFormulaDetail = document.getElementById('d15-formula-detail');

    if (!slotsContainer || !svgWrap) return;

    var state = {
      testType: 'standard',
      eye: 'OD',
      view: 'classic',
      order: PERFECT_ORDER.slice(),
      invalidTokens: [],
      lastAnalysis: null,
      lastReportText: ''
    };

    var selectEls = [];
    var slotEls = [];
    var swatchEls = [];
    var pilotSwatch = null;

    function buildSlots() {
      slotsContainer.innerHTML = '';

      // Ficha piloto fija (P)
      var pilotCard = document.createElement('div');
      pilotCard.className = 'd15-slot d15-slot--pilot';
      var pilotPos = document.createElement('span');
      pilotPos.className = 'd15-slot__pos';
      pilotPos.textContent = en ? 'Pilot' : 'Piloto';
      pilotSwatch = document.createElement('span');
      pilotSwatch.className = 'd15-swatch';
      pilotSwatch.setAttribute('aria-hidden', 'true');
      var pilotFixed = document.createElement('span');
      pilotFixed.className = 'd15-slot__fixed';
      pilotFixed.textContent = en ? 'P (fixed)' : 'P (fijo)';
      pilotCard.appendChild(pilotPos);
      pilotCard.appendChild(pilotSwatch);
      pilotCard.appendChild(pilotFixed);
      slotsContainer.appendChild(pilotCard);

      // Posiciones editables 1..15
      for (var pos = 0; pos < 15; pos++) {
        (function (index) {
          var card = document.createElement('div');
          card.className = 'd15-slot d15-slot--ok';

          var posLabel = document.createElement('label');
          posLabel.className = 'd15-slot__pos';
          posLabel.htmlFor = 'd15-cap-' + (index + 1);
          posLabel.textContent = '#' + (index + 1);

          var swatch = document.createElement('span');
          swatch.className = 'd15-swatch';
          swatch.setAttribute('aria-hidden', 'true');

          var sel = document.createElement('select');
          sel.id = 'd15-cap-' + (index + 1);
          sel.className = 'd15-slot__select';
          sel.setAttribute('aria-label', (en ? 'Cap at position ' : 'Disco en posición ') + (index + 1));

          for (var optVal = 1; optVal <= 15; optVal++) {
            var opt = document.createElement('option');
            opt.value = String(optVal);
            opt.textContent = String(optVal);
            sel.appendChild(opt);
          }

          sel.addEventListener('change', function () {
            state.order[index] = Number(sel.value);
            state.invalidTokens = [];
            clearActivePreset();
            syncSequenceInput();
            render();
          });

          card.appendChild(posLabel);
          card.appendChild(swatch);
          card.appendChild(sel);
          slotsContainer.appendChild(card);

          slotEls.push(card);
          swatchEls.push(swatch);
          selectEls.push(sel);
        })(pos);
      }
    }

    function clearActivePreset() {
      presetBtns.forEach(function (b) { b.classList.remove('is-active'); });
    }

    function syncSequenceInput() {
      if (seqInput) {
        seqInput.value = state.order.join(', ');
      }
    }

    function syncControls() {
      testTypeBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.d15Test === state.testType));
      });
      eyeBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.d15Eye === state.eye));
      });
      viewBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.d15View === state.view));
      });
    }

    function render() {
      if (pilotSwatch) {
        pilotSwatch.style.backgroundColor = getCapColor(0, state.testType);
      }

      var validation = validateOrder(state.order, state.invalidTokens);
      var dupMap = {};
      validation.duplicates.forEach(function (d) { dupMap[d] = true; });

      for (var i = 0; i < 15; i++) {
        var val = state.order[i];
        selectEls[i].value = String(val);
        swatchEls[i].style.backgroundColor = getCapColor(val, state.testType);
        var isDup = Boolean(dupMap[val]);
        slotEls[i].classList.toggle('d15-slot--dup', isDup);
        slotEls[i].classList.toggle('d15-slot--ok', !isDup);
      }

      if (validationBar && validationText) {
        if (validation.valid) {
          validationBar.classList.remove('is-error');
          validationText.textContent = en
            ? 'Valid sequence: all 15 caps are present without duplicates.'
            : 'Secuencia válida: los 15 discos están presentes sin repeticiones.';
        } else {
          validationBar.classList.add('is-error');
          var msgParts = [];
          if (validation.duplicates.length) {
            msgParts.push((en ? 'duplicates: ' : 'repetidos: ') + validation.duplicates.join(', '));
          }
          if (validation.missing.length) {
            msgParts.push((en ? 'missing: ' : 'faltan: ') + validation.missing.join(', '));
          }
          if (validation.invalidTokens.length) {
            msgParts.push((en ? 'invalid: ' : 'inválidos: ') + validation.invalidTokens.join(', '));
          }
          if (validation.length !== 15 && !validation.missing.length) {
            msgParts.push(en ? '15 values required (got ' + validation.length + ')' : 'se requieren 15 valores (hay ' + validation.length + ')');
          }
          validationText.textContent = (en ? 'Check sequence — ' : 'Revisá la secuencia — ') + msgParts.join(' · ');
        }
      }

      var isDark = document.documentElement.dataset.theme === 'dark';

      if (!validation.valid) {
        state.lastAnalysis = null;
        state.lastReportText = '';
        if (elClassLabel) elClassLabel.textContent = en ? 'Incomplete or duplicate sequence' : 'Secuencia incompleta o duplicada';
        if (elStatusBadge) {
          elStatusBadge.textContent = en ? 'Check input' : 'Revisar datos';
          elStatusBadge.dataset.status = 'critical';
        }
        [elAngle, elCIndex, elSIndex, elTes, elCrossings, elCci, elFm100Val].forEach(function (el) {
          if (el) el.textContent = '—';
        });
        if (elFormulaDetail) {
          elFormulaDetail.textContent = en
            ? 'Fix duplicate or missing caps to recalculate the plot and indices.'
            : 'Corregí los discos repetidos o faltantes para recalcular el gráfico y los índices.';
        }
        if (elNote) {
          elNote.textContent = en
            ? 'Each number from 1 to 15 must appear exactly once.'
            : 'Cada número del 1 al 15 debe aparecer exactamente una vez.';
          elNote.className = 'clinical-note clinical-note--warning';
          elNote.hidden = false;
        }
        svgWrap.innerHTML = '<div class="d15-svg-placeholder">' +
          (en ? 'Fix the sequence to generate the polar chart.' : 'Corregí la secuencia para generar el gráfico polar.') +
          '</div>';
        return;
      }

      var res = analyzeFarnsworthD15(state.order, state.testType, activeLang);
      state.lastAnalysis = res;

      if (elClassLabel) elClassLabel.textContent = res.classification.label;
      if (elStatusBadge) {
        var badgeText = res.classification.status === 'normal'
          ? 'Normal'
          : (res.classification.status === 'low' ? (en ? 'Borderline' : 'Límite') : (en ? 'Abnormal' : 'Alterado'));
        elStatusBadge.textContent = badgeText;
        elStatusBadge.dataset.status = res.classification.status;
      }

      if (elAngle) elAngle.textContent = (res.angle >= 0 ? '+' : '') + fmtNum(res.angle, 1, activeLang) + '°';
      if (elCIndex) elCIndex.textContent = fmtNum(res.cIndex, 2, activeLang);
      if (elSIndex) elSIndex.textContent = fmtNum(res.sIndex, 2, activeLang);
      if (elTes) elTes.textContent = fmtNum(res.tes, 1, activeLang);
      if (elCrossings) elCrossings.textContent = res.majorCrossings + ' / ' + res.minorTranspositions;
      if (elCci) elCci.textContent = fmtNum(res.tcds, 1, activeLang) + ' (' + fmtNum(res.cci, 2, activeLang) + ')';

      if (elFm100Card && elFm100Val && fm100Toggle) {
        elFm100Card.hidden = !fm100Toggle.checked;
        elFm100Val.textContent = String(res.fm100Tes);
      }

      if (elNote) {
        elNote.textContent = res.classification.note;
        elNote.className = (res.classification.status === 'high' || res.classification.status === 'critical')
          ? 'clinical-note clinical-note--warning'
          : 'clinical-note';
        elNote.hidden = false;
      }

      if (elFormulaDetail) {
        elFormulaDetail.textContent = en
          ? 'R_major = ' + fmtNum(res.majorRadius, 2, activeLang) + ' · R_minor = ' + fmtNum(res.minorRadius, 2, activeLang) +
            ' · C-index = R_major / ' + fmtNum(TESTS[state.testType].r2, 2, activeLang) + ' = ' + fmtNum(res.cIndex, 2, activeLang)
          : 'R_mayor = ' + fmtNum(res.majorRadius, 2, activeLang) + ' · R_menor = ' + fmtNum(res.minorRadius, 2, activeLang) +
            ' · C-index = R_mayor / ' + fmtNum(TESTS[state.testType].r2, 2, activeLang) + ' = ' + fmtNum(res.cIndex, 2, activeLang);
      }

      svgWrap.innerHTML = buildFarnsworthSvg(state.order, res, {
        view: state.view,
        testType: state.testType,
        dark: isDark,
        standalone: false,
        lang: activeLang
      });

      var reportLines = en
        ? [
            'CalcFisio — ' + res.testName + ' (' + state.eye + ')',
            'Sequence: P, ' + res.order.join(', '),
            'Preliminary classification: ' + res.classification.label,
            'Confusion angle: ' + (res.angle >= 0 ? '+' : '') + fmtNum(res.angle, 1, activeLang) + '°',
            'C-index (severity): ' + fmtNum(res.cIndex, 2, activeLang) + ' [normal ≤ 1.78]',
            'S-index (selectivity): ' + fmtNum(res.sIndex, 2, activeLang),
            'TES (Vingrys): ' + fmtNum(res.tes, 1, activeLang) + ' (R_major ' + fmtNum(res.majorRadius, 2, activeLang) + ' / R_minor ' + fmtNum(res.minorRadius, 2, activeLang) + ')',
            'Major crossings / minor transpositions: ' + res.majorCrossings + ' / ' + res.minorTranspositions,
            'TCDS (CCI): ' + fmtNum(res.tcds, 1, activeLang) + ' (' + fmtNum(res.cci, 2, activeLang) + ')'
          ]
        : [
            'CalcFisio — ' + res.testName + ' (' + state.eye + ')',
            'Secuencia: P, ' + res.order.join(', '),
            'Clasificación orientativa: ' + res.classification.label,
            'Ángulo de confusión: ' + (res.angle >= 0 ? '+' : '') + fmtNum(res.angle, 1, activeLang) + '°',
            'C-index (severidad): ' + fmtNum(res.cIndex, 2, activeLang) + ' [normal ≤ 1,78]',
            'S-index (selectividad): ' + fmtNum(res.sIndex, 2, activeLang),
            'TES (Vingrys): ' + fmtNum(res.tes, 1, activeLang) + ' (R_mayor ' + fmtNum(res.majorRadius, 2, activeLang) + ' / R_menor ' + fmtNum(res.minorRadius, 2, activeLang) + ')',
            'Cruces mayores / transposiciones menores: ' + res.majorCrossings + ' / ' + res.minorTranspositions,
            'TCDS (CCI): ' + fmtNum(res.tcds, 1, activeLang) + ' (' + fmtNum(res.cci, 2, activeLang) + ')'
          ];
      if (fm100Toggle && fm100Toggle.checked) {
        reportLines.push((en ? 'FM-100 style TES: ' : 'TES estilo FM-100: ') + res.fm100Tes);
      }
      state.lastReportText = reportLines.join('\n');
    }

    function applyPreset(key) {
      var p = PRESETS[key];
      if (!p) return;
      state.order = p.order.slice();
      state.invalidTokens = [];
      presetBtns.forEach(function (b) {
        b.classList.toggle('is-active', b.dataset.d15Preset === key);
      });
      syncSequenceInput();
      render();
    }

    function applyTextSequence() {
      if (!seqInput) return;
      clearActivePreset();
      var parsed = parseSequenceText(seqInput.value);
      state.invalidTokens = parsed.invalidTokens;
      if (parsed.values.length === 15) {
        state.order = parsed.values.slice();
      } else {
        // Rellenar visualmente hasta 15 para mostrar duplicados/faltantes claros
        var check = validateOrder(parsed.values, parsed.invalidTokens);
        if (validationBar && validationText) {
          validationBar.classList.add('is-error');
          var parts = [];
          parts.push(en ? 'entered ' + parsed.values.length + ' of 15 caps' : 'ingresaste ' + parsed.values.length + ' de 15 discos');
          if (check.duplicates.length) parts.push((en ? 'duplicates: ' : 'repetidos: ') + check.duplicates.join(', '));
          if (check.missing.length) parts.push((en ? 'missing: ' : 'faltan: ') + check.missing.join(', '));
          if (parsed.invalidTokens.length) parts.push((en ? 'invalid: ' : 'inválidos: ') + parsed.invalidTokens.join(', '));
          validationText.textContent = (en ? 'Incomplete quick sequence — ' : 'Secuencia rápida incompleta — ') + parts.join(' · ');
        }
        return;
      }
      render();
    }

    testTypeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.testType = btn.dataset.d15Test === 'desaturated' ? 'desaturated' : 'standard';
        syncControls();
        render();
      });
    });

    eyeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.eye = btn.dataset.d15Eye || 'OD';
        syncControls();
        render();
      });
    });

    viewBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.view = btn.dataset.d15View === 'cieluv' ? 'cieluv' : 'classic';
        syncControls();
        render();
      });
    });

    presetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.dataset.d15Preset);
      });
    });

    if (applySeqBtn) {
      applySeqBtn.addEventListener('click', applyTextSequence);
    }

    if (seqInput) {
      seqInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyTextSequence();
        }
      });
    }

    if (fm100Toggle) {
      fm100Toggle.addEventListener('change', render);
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        applyPreset('normal');
      });
    }

    if (shuffleBtn) {
      shuffleBtn.addEventListener('click', function () {
        var arr = PERFECT_ORDER.slice();
        for (var i = arr.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
        state.order = arr;
        state.invalidTokens = [];
        clearActivePreset();
        syncSequenceInput();
        render();
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        if (!state.lastAnalysis) return;
        var svgContent = buildFarnsworthSvg(state.order, state.lastAnalysis, {
          view: state.view,
          testType: state.testType,
          standalone: true,
          eyeLabel: state.eye,
          lang: activeLang
        });
        var blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'farnsworth-d15-' + state.testType + '-' + state.eye.toLowerCase() + '.svg';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!state.lastReportText) return;
        utils.copyToClipboard(state.lastReportText, copyBtn);
      });
    }

    // Re-renderizar el SVG al alternar modo claro/oscuro para mantener contraste óptimo
    if (typeof MutationObserver !== 'undefined') {
      var observer = new MutationObserver(function (mutations) {
        for (var m = 0; m < mutations.length; m++) {
          if (mutations[m].attributeName === 'data-theme') {
            render();
            break;
          }
        }
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    buildSlots();
    syncControls();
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
    TESTS: TESTS,
    PRESETS: PRESETS,
    PERFECT_ORDER: PERFECT_ORDER,
    parseSequenceText: parseSequenceText,
    validateOrder: validateOrder,
    analyzeFarnsworthD15: analyzeFarnsworthD15,
    computeFm100StyleTes: computeFm100StyleTes,
    buildFarnsworthSvg: buildFarnsworthSvg
  };
});
