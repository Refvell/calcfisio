#!/usr/bin/env node
/**
 * CalcFisio — Descarga y empaqueta tablas oficiales LMS de la OMS (2006 y 2007)
 * desde los repositorios oficiales de GitHub:
 *   - WorldHealthOrganization/anthro (0–5 años)
 *   - WorldHealthOrganization/anthroplus (5–19 años)
 *
 * Genera: public/assets/js/who-lms-data.js (UMD sin dependencias externas)
 *
 * Uso:
 *   npm run build:who
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../public/assets/js/who-lms-data.js');
const DAYS_PER_MONTH = 30.4375;

function fetchRaw(repoPath) {
  return execFileSync(
    'gh',
    ['api', '-H', 'Accept: application/vnd.github.raw', repoPath],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
  );
}

function parseTsv(raw) {
  const lines = raw.replace(/\r/g, '').trim().split('\n');
  const header = lines[0].split('\t').map((h) => h.trim().toLowerCase());
  const sexIdx = header.indexOf('sex');
  const xIdx = header.indexOf('age') !== -1
    ? header.indexOf('age')
    : header.indexOf('length') !== -1
      ? header.indexOf('length')
      : header.indexOf('height');
  const lIdx = header.indexOf('l');
  const mIdx = header.indexOf('m');
  const sIdx = header.indexOf('s');
  const lohIdx = header.indexOf('loh') !== -1 ? header.indexOf('loh') : header.indexOf('lorh');

  if ([sexIdx, xIdx, lIdx, mIdx, sIdx].some((i) => i === -1)) {
    throw new Error(`Encabezado TSV inesperado: ${lines[0]}`);
  }

  const map = { 1: new Map(), 2: new Map() };
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = line.split('\t');
    const sex = Number(cols[sexIdx]);
    if (sex !== 1 && sex !== 2) continue;
    const xRaw = Number(cols[xIdx]);
    const key = Math.round(xRaw * 10) / 10;
    const l = Number(cols[lIdx]);
    const m = Number(cols[mIdx]);
    const s = Number(cols[sIdx]);
    const loh = lohIdx !== -1 ? String(cols[lohIdx] || '').trim().toUpperCase() : '';
    if (!Number.isFinite(l) || !Number.isFinite(m) || !Number.isFinite(s)) {
      throw new Error(`Valores inválidos en línea ${i + 1}: ${line}`);
    }
    map[sex].set(key, { l, m, s, loh });
  }
  return map;
}

function roundTuple(row) {
  if (!row) {
    throw new Error('Fila LMS faltante al muestrear la tabla oficial OMS.');
  }
  return [
    Number(row.l.toFixed(4)),
    Number(row.m.toFixed(4)),
    Number(row.s.toFixed(5))
  ];
}

function assertFiniteMatrix(label, rows, expectedLen) {
  if (!Array.isArray(rows) || rows.length !== expectedLen) {
    throw new Error(`${label}: longitud esperada ${expectedLen}, obtenida ${rows?.length}`);
  }
  rows.forEach((t, idx) => {
    if (!Array.isArray(t) || t.length !== 3 || t.some((v) => !Number.isFinite(v))) {
      throw new Error(`${label}[${idx}]: tupla LMS inválida: ${JSON.stringify(t)}`);
    }
  });
}

function buildSexData(sexCode, tables) {
  const { weianthro, lenanthro, bmianthro, hcanthro, wflanthro, wfhanthro, wfawho2007, hfawho2007, bfawho2007 } = tables;

  // wfa: 0..120 meses (paso 1)
  const wfa = [];
  for (let m = 0; m <= 60; m++) {
    const day = Math.min(1826, Math.round(m * DAYS_PER_MONTH));
    wfa.push(roundTuple(weianthro[sexCode].get(day)));
  }
  for (let m = 61; m <= 120; m++) {
    wfa.push(roundTuple(wfawho2007[sexCode].get(m)));
  }
  assertFiniteMatrix(`sex${sexCode}.wfa`, wfa, 121);

  // lhfaL: 0..24 meses decúbito (m=24 -> día 730, loh='L')
  const lhfaL = [];
  for (let m = 0; m <= 24; m++) {
    const day = Math.min(730, Math.round(m * DAYS_PER_MONTH));
    const row = lenanthro[sexCode].get(day);
    if (!row || row.loh !== 'L') {
      throw new Error(`sex${sexCode}.lhfaL m=${m} día=${day} no es 'L'`);
    }
    lhfaL.push(roundTuple(row));
  }
  assertFiniteMatrix(`sex${sexCode}.lhfaL`, lhfaL, 25);

  // lhfaH: 24..228 meses bipedestación (m=24 -> día 731, loh='H')
  const lhfaH = [];
  const row731L = lenanthro[sexCode].get(731);
  if (!row731L || row731L.loh !== 'H') {
    throw new Error(`sex${sexCode}.lhfaH día=731 no es 'H'`);
  }
  lhfaH.push(roundTuple(row731L));
  for (let m = 25; m <= 60; m++) {
    const day = Math.min(1826, Math.round(m * DAYS_PER_MONTH));
    const row = lenanthro[sexCode].get(day);
    if (!row || row.loh !== 'H') {
      throw new Error(`sex${sexCode}.lhfaH m=${m} día=${day} no es 'H'`);
    }
    lhfaH.push(roundTuple(row));
  }
  for (let m = 61; m <= 228; m++) {
    lhfaH.push(roundTuple(hfawho2007[sexCode].get(m)));
  }
  assertFiniteMatrix(`sex${sexCode}.lhfaH`, lhfaH, 205);

  // bfaL: 0..24 meses decúbito (m=24 -> día 730, loh='L')
  const bfaL = [];
  for (let m = 0; m <= 24; m++) {
    const day = Math.min(730, Math.round(m * DAYS_PER_MONTH));
    const row = bmianthro[sexCode].get(day);
    if (!row || row.loh !== 'L') {
      throw new Error(`sex${sexCode}.bfaL m=${m} día=${day} no es 'L'`);
    }
    bfaL.push(roundTuple(row));
  }
  assertFiniteMatrix(`sex${sexCode}.bfaL`, bfaL, 25);

  // bfaH: 24..228 meses bipedestación (m=24 -> día 731, loh='H')
  const bfaH = [];
  const row731B = bmianthro[sexCode].get(731);
  if (!row731B || row731B.loh !== 'H') {
    throw new Error(`sex${sexCode}.bfaH día=731 no es 'H'`);
  }
  bfaH.push(roundTuple(row731B));
  for (let m = 25; m <= 60; m++) {
    const day = Math.min(1826, Math.round(m * DAYS_PER_MONTH));
    const row = bmianthro[sexCode].get(day);
    if (!row || row.loh !== 'H') {
      throw new Error(`sex${sexCode}.bfaH m=${m} día=${day} no es 'H'`);
    }
    bfaH.push(roundTuple(row));
  }
  for (let m = 61; m <= 228; m++) {
    bfaH.push(roundTuple(bfawho2007[sexCode].get(m)));
  }
  assertFiniteMatrix(`sex${sexCode}.bfaH`, bfaH, 205);

  // hcfa: 0..60 meses
  const hcfa = [];
  for (let m = 0; m <= 60; m++) {
    const day = Math.min(1826, Math.round(m * DAYS_PER_MONTH));
    hcfa.push(roundTuple(hcanthro[sexCode].get(day)));
  }
  assertFiniteMatrix(`sex${sexCode}.hcfa`, hcfa, 61);

  // wfl: 45..110 cm (paso 1 cm)
  const wfl = [];
  for (let cm = 45; cm <= 110; cm++) {
    wfl.push(roundTuple(wflanthro[sexCode].get(cm)));
  }
  assertFiniteMatrix(`sex${sexCode}.wfl`, wfl, 66);

  // wfh: 65..120 cm (paso 1 cm)
  const wfh = [];
  for (let cm = 65; cm <= 120; cm++) {
    wfh.push(roundTuple(wfhanthro[sexCode].get(cm)));
  }
  assertFiniteMatrix(`sex${sexCode}.wfh`, wfh, 56);

  return {
    wfa: { start: 0, step: 1, unit: 'mo', rows: wfa },
    lhfaL: { start: 0, step: 1, unit: 'mo', rows: lhfaL },
    lhfaH: { start: 24, step: 1, unit: 'mo', rows: lhfaH },
    bfaL: { start: 0, step: 1, unit: 'mo', rows: bfaL },
    bfaH: { start: 24, step: 1, unit: 'mo', rows: bfaH },
    hcfa: { start: 0, step: 1, unit: 'mo', rows: hcfa },
    wfl: { start: 45, step: 1, unit: 'cm', rows: wfl },
    wfh: { start: 65, step: 1, unit: 'cm', rows: wfh }
  };
}

async function main() {
  console.log('Descargando tablas oficiales OMS (anthro + anthroplus)...');
  const sources = {
    weianthro: 'repos/WorldHealthOrganization/anthro/contents/data-raw/growthstandards/weianthro.txt',
    lenanthro: 'repos/WorldHealthOrganization/anthro/contents/data-raw/growthstandards/lenanthro.txt',
    bmianthro: 'repos/WorldHealthOrganization/anthro/contents/data-raw/growthstandards/bmianthro.txt',
    hcanthro: 'repos/WorldHealthOrganization/anthro/contents/data-raw/growthstandards/hcanthro.txt',
    wflanthro: 'repos/WorldHealthOrganization/anthro/contents/data-raw/growthstandards/wflanthro.txt',
    wfhanthro: 'repos/WorldHealthOrganization/anthro/contents/data-raw/growthstandards/wfhanthro.txt',
    wfawho2007: 'repos/WorldHealthOrganization/anthroplus/contents/data-raw/growthstandards/wfawho2007.txt',
    hfawho2007: 'repos/WorldHealthOrganization/anthroplus/contents/data-raw/growthstandards/hfawho2007.txt',
    bfawho2007: 'repos/WorldHealthOrganization/anthroplus/contents/data-raw/growthstandards/bfawho2007.txt'
  };

  const tables = {};
  for (const [key, apiPath] of Object.entries(sources)) {
    const raw = fetchRaw(apiPath);
    tables[key] = parseTsv(raw);
    console.log(`  ✓ ${key} (niños: ${tables[key][1].size}, niñas: ${tables[key][2].size})`);
  }

  const data = {
    meta: {
      source: 'WHO Child Growth Standards (2006, 0-5y) & WHO Reference (2007, 5-19y)',
      repositories: [
        'WorldHealthOrganization/anthro',
        'WorldHealthOrganization/anthroplus'
      ],
      daysPerMonth: DAYS_PER_MONTH,
      tuple: '[L, M, S]'
    },
    boys: buildSexData(1, tables),
    girls: buildSexData(2, tables)
  };

  const out = `/**
 * CalcFisio — Tablas oficiales LMS de la OMS (2006, 0–5 años; 2007, 5–19 años)
 * Generado automáticamente por scripts/build-who-lms.mjs desde:
 *   - WorldHealthOrganization/anthro
 *   - WorldHealthOrganization/anthroplus
 *
 * NO editar manualmente. Regenerar con: npm run build:who
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalcFisioWhoLms = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return ${JSON.stringify(data)};
});
`;

  await fs.writeFile(OUT_FILE, out, 'utf8');
  console.log(`✓ Generado ${OUT_FILE} (${(Buffer.byteLength(out) / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
