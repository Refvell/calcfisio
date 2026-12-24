#!/usr/bin/env node
/**
 * CalcFisio — Generador estático para las 10 calculadoras de Oftalmología en ES y EN (20 HTML)
 *
 * Mantiene el diseño, estilos CSS compartidos, espacios reservados de AdSense,
 * selector discreto de idioma (ES | EN) y etiquetas hreflang consistentes en todas las páginas.
 *
 * Uso:
 *   npm run build:pages
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const SITE_URL = (process.env.SITE_URL || 'https://calcfisio.com').replace(/\/+$/, '');

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildLangSwitch(lang, esHref, enHref) {
  if (lang === 'en') {
    return `<div class="lang-switch" role="group" aria-label="Language switcher">
          <a href="${esHref}" class="lang-switch__item" hreflang="es" lang="es" title="Ver en español">ES</a>
          <span class="lang-switch__item is-active" aria-current="true">EN</span>
        </div>`;
  }
  return `<div class="lang-switch" role="group" aria-label="Selector de idioma">
          <span class="lang-switch__item is-active" aria-current="true">ES</span>
          <a href="${enHref}" class="lang-switch__item" hreflang="en" lang="en" title="View in English">EN</a>
        </div>`;
}

function renderPage(cfg, lang) {
  const isEn = lang === 'en';
  const loc = cfg[lang];
  const esCanonical = `${SITE_URL}/calculadoras/${cfg.slugEs}`;
  const enCanonical = `${SITE_URL}/en/calculators/${cfg.slugEn}`;
  const selfCanonical = isEn ? enCanonical : esCanonical;
  const esHref = `/calculadoras/${cfg.slugEs}.html`;
  const enHref = `/en/calculators/${cfg.slugEn}.html`;
  const homeHref = isEn ? '/en/' : '/';
  const isClin = cfg.specialty === 'clin';
  const specHref = isClin
    ? (isEn ? '/en/#internal-medicine' : '/#clinica')
    : (isEn ? '/en/#ophthalmology' : '/#oftalmologia');
  const specLabel = isClin
    ? (isEn ? 'Internal Medicine' : 'Clínica Médica')
    : (isEn ? 'Ophthalmology' : 'Oftalmología');

  const navItems = isEn
    ? `<li><a href="/en/">Home</a></li>
            <li><a href="/en/#ophthalmology"${isClin ? '' : ' aria-current="page"'}>Ophthalmology</a></li>
            <li><a href="/en/#pediatrics">Pediatrics</a></li>
            <li><a href="/en/#internal-milieu">Internal Milieu</a></li>
            <li><a href="/en/#internal-medicine"${isClin ? ' aria-current="page"' : ''}>Internal Medicine</a></li>`
    : `<li><a href="/">Inicio</a></li>
            <li><a href="/#oftalmologia"${isClin ? '' : ' aria-current="page"'}>Oftalmología</a></li>
            <li><a href="/#pediatria">Pediatría</a></li>
            <li><a href="/#medio-interno">Medio Interno</a></li>
            <li><a href="/#clinica"${isClin ? ' aria-current="page"' : ''}>Clínica Médica</a></li>`;

  const mainClass = cfg.printable ? 'container is-printable-schedule' : 'container';
  const scriptFile = cfg.group === 'optics'
    ? '/assets/js/ophthalmology-optics.js'
    : '/assets/js/ophthalmology-clinical.js';

  const schemaJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    name: loc.h1,
    url: selfCanonical,
    inLanguage: lang,
    about: {
      '@type': 'MedicalSpecialty',
      name: specLabel
    },
    audience: {
      '@type': 'EducationalAudience',
      educationalRole: 'student'
    },
    isPartOf: {
      '@type': 'WebSite',
      name: 'CalcFisio',
      url: isEn ? `${SITE_URL}/en/` : `${SITE_URL}/`
    }
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(loc.title)}</title>
  <meta name="description" content="${escapeHtml(loc.description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${selfCanonical}">
  <link rel="alternate" hreflang="es" href="${esCanonical}">
  <link rel="alternate" hreflang="en" href="${enCanonical}">
  <link rel="alternate" hreflang="x-default" href="${esCanonical}">

  <meta property="og:type" content="website">
  <meta property="og:locale" content="${isEn ? 'en_US' : 'es_ES'}">
  <meta property="og:site_name" content="CalcFisio">
  <meta property="og:title" content="${escapeHtml(loc.title)}">
  <meta property="og:description" content="${escapeHtml(loc.description)}">
  <meta property="og:url" content="${selfCanonical}">

  <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">

  <!-- Anti-FOUC -->
  <script>
    (function () {
      try {
        var t = localStorage.getItem('calcfisio-theme');
        if (t !== 'dark' && t !== 'light') {
          t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        document.documentElement.dataset.theme = t;
      } catch (e) {}
    })();
  </script>

  <link rel="stylesheet" href="/assets/css/styles.css">

  <!-- GOOGLE ADSENSE (futuro): reemplazá ca-pub-XXXXXXXXXXXXXXXX por tu ID de editor y descomentá -->
  <!--
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX"
    crossorigin="anonymous"></script>
  -->

  <script type="application/ld+json">
  ${schemaJson.replace(/\n/g, '\n  ')}
  </script>
</head>
<body data-calc-id="${cfg.calcId}">
  <a href="#main-content" class="skip-link">${isEn ? 'Skip to main content' : 'Saltar al contenido principal'}</a>

  <header class="site-header">
    <div class="container site-header__inner">
      <a href="${homeHref}" class="brand" aria-label="CalcFisio">
        <img src="/assets/favicon.svg" alt="" class="brand__mark" width="30" height="30">
        <span>CalcFisio</span>
      </a>

      <div class="nav-wrap">
        <nav aria-label="${isEn ? 'Categories' : 'Categorías'}">
          <ul class="nav-links">
            ${navItems}
          </ul>
        </nav>

        ${buildLangSwitch(lang, esHref, enHref)}

        <button type="button" id="theme-toggle" class="theme-toggle" aria-label="${isEn ? 'Switch to dark mode' : 'Cambiar a modo oscuro'}" aria-pressed="false">
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>
          </svg>
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="main-content" class="${mainClass}">
    <nav class="breadcrumb" aria-label="${isEn ? 'Breadcrumb' : 'Ruta de navegación'}">
      <a href="${homeHref}">${isEn ? 'Home' : 'Inicio'}</a>
      <span class="breadcrumb__sep" aria-hidden="true">›</span>
      <a href="${specHref}">${specLabel}</a>
      <span class="breadcrumb__sep" aria-hidden="true">›</span>
      <span aria-current="page">${escapeHtml(loc.breadcrumb)}</span>
    </nav>

    <header class="page-header">
      <h1 class="page-header__title">${escapeHtml(loc.h1)}</h1>
      <p class="page-header__lead">${escapeHtml(loc.lead)}</p>
    </header>

    ${loc.body}

    <!-- ADSENSE: Bloque in-article (opcional) -->
    <div class="ad-slot ad-slot--in-article" aria-label="${isEn ? 'Advertisement' : 'Espacio publicitario'}">
      <!--
      <span class="ad-slot__label">${isEn ? 'Ad' : 'Publicidad'}</span>
      <ins class="adsbygoogle"
        style="display:block; text-align:center;"
        data-ad-layout="in-article"
        data-ad-format="fluid"
        data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
        data-ad-slot="YYYYYYYYYY"></ins>
      <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
      -->
    </div>

    <article class="didactic-section">
      ${loc.didactic}
      <aside class="disclaimer">
        <strong>${isEn ? 'Educational disclaimer:' : 'Aviso educativo:'}</strong> ${escapeHtml(loc.disclaimer)}
      </aside>
    </article>

    <!-- ADSENSE: Banner inferior (opcional) -->
    <div class="ad-slot ad-slot--leaderboard" aria-label="${isEn ? 'Advertisement' : 'Espacio publicitario'}">
      <!--
      <span class="ad-slot__label">${isEn ? 'Ad' : 'Publicidad'}</span>
      <ins class="adsbygoogle"
        style="display:block"
        data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
        data-ad-slot="YYYYYYYYYY"
        data-ad-format="auto"
        data-full-width-responsive="true"></ins>
      <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
      -->
    </div>

    <div class="back-catalog">
      <a href="${specHref}" class="btn btn--secondary">${isEn ? `← Back to ${specLabel} catalog` : `← Volver al catálogo de ${specLabel}`}</a>
    </div>
  </main>

  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div>
        <div class="site-footer__brand">CalcFisio</div>
        <p class="site-footer__note">
          ${isClin
            ? (isEn
              ? 'Educational physiology and clinical medicine calculators. They do not replace clinical judgment or licensed care.'
              : 'Calculadoras de fisiología y clínica médica con fines educativos. No reemplazan la evaluación ni el criterio profesional.')
            : (isEn
              ? 'Educational physiology and ophthalmology calculators. They do not replace clinical judgment or a licensed eye exam.'
              : 'Calculadoras de fisiología y oftalmología con fines educativos. No reemplazan la evaluación ni el criterio profesional.')}
        </p>
      </div>
      <div class="site-footer__right">
        <nav class="site-footer__links" aria-label="${isEn ? 'Specialties' : 'Especialidades'}">
          <a href="${isEn ? '/en/#ophthalmology' : '/#oftalmologia'}">${isEn ? 'Ophthalmology' : 'Oftalmología'}</a>
          <a href="${isEn ? '/en/#pediatrics' : '/#pediatria'}">${isEn ? 'Pediatrics' : 'Pediatría'}</a>
          <a href="${isEn ? '/en/#internal-milieu' : '/#medio-interno'}">${isEn ? 'Internal Milieu' : 'Medio Interno'}</a>
          <a href="${isEn ? '/en/#internal-medicine' : '/#clinica'}">${isEn ? 'Internal Medicine' : 'Clínica Médica'}</a>
        </nav>
        <nav class="site-footer__links site-footer__legal" aria-label="${isEn ? 'Legal and contact' : 'Información legal y contacto'}">
          <a href="${isEn ? '/en/about' : '/acerca-de'}">${isEn ? 'About' : 'Acerca de'}</a>
          <a href="${isEn ? '/en/medical-disclaimer' : '/aviso-medico'}">${isEn ? 'Medical Disclaimer' : 'Aviso Médico'}</a>
          <a href="${isEn ? '/en/privacy' : '/privacidad'}">${isEn ? 'Privacy Policy' : 'Privacidad'}</a>
          <a href="${isEn ? '/en/contact' : '/contacto'}">${isEn ? 'Contact' : 'Contacto'}</a>
        </nav>
      </div>
    </div>
  </footer>

  <script src="/assets/js/theme.js" defer></script>
  <script src="/assets/js/calc-utils.js" defer></script>
  <script src="${scriptFile}" defer></script>
</body>
</html>
`;
}

// ===========================================================================
// Definición de las 10 nuevas calculadoras de Oftalmología (ES + EN)
// ===========================================================================

const PAGES = [
  // 1. Conversor de Agudeza Visual
  {
    calcId: 'visual-acuity',
    group: 'optics',
    slugEs: 'conversor-agudeza-visual',
    slugEn: 'visual-acuity-converter',
    es: {
      title: 'Conversor de Agudeza Visual: Décimas (9/10), Snellen, Decimal, LogMAR y Jaeger | CalcFisio',
      description: 'Convertí al instante entre Décimas (10/10, 9/10, 8/10), Snellen (20/20 y 6/6), Decimal, LogMAR, Jaeger y letras ETDRS. Incluye tabla interactiva.',
      breadcrumb: 'Agudeza visual',
      h1: 'Conversor de Agudeza Visual',
      lead: 'Equivalencia inmediata entre Décimas (10/10, 9/10, 8/10…), Snellen (pies 20/20 y metros 6/6), escala Decimal, LogMAR, ETDRS y Jaeger.',
      disclaimer: 'Los equivalentes de Jaeger varían ligeramente según fabricante y distancia de lectura (35–40 cm). Verificá siempre con la cartilla clínica utilizada.',
      body: `<section class="calc-layout" aria-label="Conversor de agudeza visual">
      <div class="panel">
        <h2 class="panel__title">Escala de entrada</h2>
        <p class="panel__subtitle">Elegí el formato original o hacé clic en cualquier fila de la tabla.</p>
        <div class="oph-tabs" role="group" aria-label="Formato de agudeza visual">
          <button type="button" class="oph-tab" data-va-mode="tenths" aria-pressed="false">Décimas (x/10)</button>
          <button type="button" class="oph-tab" data-va-mode="snellen_ft" aria-pressed="true">Snellen (20/x)</button>
          <button type="button" class="oph-tab" data-va-mode="snellen_m" aria-pressed="false">Snellen (6/x)</button>
          <button type="button" class="oph-tab" data-va-mode="decimal" aria-pressed="false">Decimal</button>
          <button type="button" class="oph-tab" data-va-mode="logmar" aria-pressed="false">LogMAR</button>
          <button type="button" class="oph-tab" data-va-mode="jaeger" aria-pressed="false">Jaeger</button>
        </div>

        <div class="calc-form" style="margin-top:1rem;">
          <div class="field-group" data-va-group="tenths" hidden>
            <label for="va-tenths" class="field-label">Décimas sobre 10 (ej. 9/10 = 0,90)</label>
            <div class="input-unit-row">
              <input id="va-tenths" type="text" inputmode="decimal" class="field-input" value="9" placeholder="Ej: 9">
              <span class="field-unit-select" style="display:flex;align-items:center;">/ 10</span>
            </div>
            <div class="presets" style="margin-top:0.55rem;">
              <span class="presets__label">Décimas:</span>
              <button type="button" class="preset-btn" data-va-tenths-preset="10">10/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="9">9/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="8">8/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="7">7/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="6">6/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="5">5/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="4">4/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="3">3/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="2">2/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="1">1/10</button>
            </div>
          </div>

          <div class="field-group" data-va-group="snellen">
            <label for="va-den" class="field-label">Fracción Snellen</label>
            <div class="oph-two-col">
              <input id="va-num" type="text" inputmode="decimal" class="field-input" value="20" aria-label="Numerador Snellen">
              <input id="va-den" type="text" inputmode="decimal" class="field-input" value="20" aria-label="Denominador Snellen">
            </div>
          </div>

          <div class="field-group" data-va-group="decimal" hidden>
            <label for="va-decimal" class="field-label">Agudeza Decimal</label>
            <input id="va-decimal" type="text" inputmode="decimal" class="field-input" value="1.00" placeholder="Ej: 0,90">
          </div>

          <div class="field-group" data-va-group="logmar" hidden>
            <label for="va-logmar" class="field-label">Valor LogMAR</label>
            <input id="va-logmar" type="text" inputmode="decimal" class="field-input" value="0.00" placeholder="Ej: 0,30">
          </div>

          <div class="field-group" data-va-group="jaeger" hidden>
            <label for="va-jaeger" class="field-label">Notación Jaeger (cercana ~35–40 cm)</label>
            <select id="va-jaeger" class="oph-input-select">
              <option value="J1+">J1+ (≈ 20/20)</option>
              <option value="J1">J1 (≈ 20/25)</option>
              <option value="J2">J2 (≈ 20/30)</option>
              <option value="J3">J3 (≈ 20/40)</option>
              <option value="J4">J4 (≈ 20/45)</option>
              <option value="J5">J5 (≈ 20/50)</option>
              <option value="J6">J6 (≈ 20/60)</option>
              <option value="J7">J7 (≈ 20/70)</option>
              <option value="J8">J8 (≈ 20/80)</option>
              <option value="J10">J10 (≈ 20/100)</option>
              <option value="J12">J12 (≈ 20/125)</option>
              <option value="J14">J14 (≈ 20/160)</option>
              <option value="J16">J16 (≈ 20/200)</option>
            </select>
          </div>

          <p id="va-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Snellen rápidos:</span>
            <button type="button" class="preset-btn" data-va-preset="15">20/15</button>
            <button type="button" class="preset-btn" data-va-preset="20">20/20</button>
            <button type="button" class="preset-btn" data-va-preset="25">20/25</button>
            <button type="button" class="preset-btn" data-va-preset="40">20/40</button>
            <button type="button" class="preset-btn" data-va-preset="70">20/70</button>
            <button type="button" class="preset-btn" data-va-preset="100">20/100</button>
            <button type="button" class="preset-btn" data-va-preset="200">20/200</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Equivalencia principal</span>
              <span id="va-badge" class="status-badge" data-status="normal">Visión normal</span>
            </div>
            <div class="oph-metric" style="margin-top:0.35rem;margin-bottom:0.55rem;border-color:var(--accent);background:var(--accent-soft);">
              <span class="oph-metric__label">Décimas (notación clínica x/10)</span>
              <span id="va-out-tenths" class="oph-metric__val" style="font-size:1.5rem;">10/10</span>
            </div>
            <div class="oph-metrics-grid oph-metrics-grid--3">
              <div class="oph-metric"><span class="oph-metric__label">Snellen (pies)</span><span id="va-out-ft" class="oph-metric__val">20/20</span></div>
              <div class="oph-metric"><span class="oph-metric__label">Snellen (metros)</span><span id="va-out-m" class="oph-metric__val">6/6</span></div>
              <div class="oph-metric"><span class="oph-metric__label">Decimal</span><span id="va-out-dec" class="oph-metric__val">1,00</span></div>
              <div class="oph-metric"><span class="oph-metric__label">LogMAR</span><span id="va-out-log" class="oph-metric__val">0,00</span></div>
              <div class="oph-metric"><span class="oph-metric__label">Jaeger aprox.</span><span id="va-out-jaeger" class="oph-metric__val">J1+</span></div>
              <div class="oph-metric"><span class="oph-metric__label">ETDRS / MAR</span><span class="oph-metric__val"><span id="va-out-etdrs">85 letras</span></span><span class="oph-metric__hint">MAR: <span id="va-out-mar">1,00′</span></span></div>
            </div>
          </div>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar equivalencias</span></button>
          </div>
        </div>
      </div>
    </section>

    <section class="panel" style="margin-top:1.5rem;" aria-label="Tabla de equivalencias de agudeza visual">
      <h2 class="panel__title">Tabla clínica de equivalencias (hacela clic para cargar)</h2>
      <div class="oph-table-wrap" style="margin-top:0.75rem;">
        <table class="oph-table">
          <thead>
            <tr><th>Décimas</th><th>Snellen (pies)</th><th>Snellen (m)</th><th>Decimal</th><th>LogMAR</th><th>Jaeger aprox.</th></tr>
          </thead>
          <tbody id="va-table-body"></tbody>
        </table>
      </div>
    </section>`,
      didactic: `<section>
        <h2>¿Cómo se calculan las equivalencias de agudeza visual?</h2>
        <p>Todas las notaciones de distancia parten del mismo concepto geométrico: el mínimo ángulo de resolución (MAR, en minutos de arco).</p>
        <ul class="oph-steps-compact">
          <li><strong>Décimas (x/10):</strong> notación clínica habitual en Argentina, España y Europa que expresa directamente la escala decimal sobre 10 (ej. <code>9/10 = 0,90 ≈ 20/22</code>, <code>10/10 = 1,00 = 20/20</code>, <code>5/10 = 0,50 = 20/40</code>).</li>
          <li><strong>Decimal:</strong> cociente directo de la fracción Snellen (ej. <code>20/40 = 0,50</code>).</li>
          <li><strong>LogMAR:</strong> <code>−log₁₀(Decimal)</code> o <code>log₁₀(denominador / numerador)</code>. Valores menores indican mejor visión (<code>0,00 = 20/20</code>).</li>
          <li><strong>ETDRS aproximado:</strong> <code>85 − 50 × LogMAR</code> (cada línea logarítmica equivale a 5 letras o 0,10 LogMAR).</li>
          <li><strong>Jaeger:</strong> escala histórica de lectura cercana no estandarizada universalmente; se muestra su correspondencia clínica habitual a ~35–40 cm.</li>
        </ul>
      </section>`
    },
    en: {
      title: 'Visual Acuity Converter: Tenths (x/10), Snellen, Decimal, LogMAR & Jaeger | CalcFisio',
      description: 'Instantly convert visual acuity between Tenths (10/10, 9/10, 8/10), Snellen (20/20 ft and 6/6 m), Decimal, LogMAR, Jaeger, and ETDRS letters.',
      breadcrumb: 'Visual acuity',
      h1: 'Visual Acuity Converter',
      lead: 'Instant equivalence between Tenths (x/10), Snellen (20/20 ft and 6/6 m), Decimal, LogMAR, estimated ETDRS letters, and near-vision Jaeger notation.',
      disclaimer: 'Jaeger print sizes vary slightly across manufacturers and testing distances (35–40 cm). Always verify against the physical reading card used in clinic.',
      body: `<section class="calc-layout" aria-label="Visual acuity converter">
      <div class="panel">
        <h2 class="panel__title">Input notation</h2>
        <p class="panel__subtitle">Choose a format or click any row in the reference chart below.</p>
        <div class="oph-tabs" role="group" aria-label="Visual acuity format">
          <button type="button" class="oph-tab" data-va-mode="tenths" aria-pressed="false">Tenths (x/10)</button>
          <button type="button" class="oph-tab" data-va-mode="snellen_ft" aria-pressed="true">Snellen (20/x)</button>
          <button type="button" class="oph-tab" data-va-mode="snellen_m" aria-pressed="false">Snellen (6/x)</button>
          <button type="button" class="oph-tab" data-va-mode="decimal" aria-pressed="false">Decimal</button>
          <button type="button" class="oph-tab" data-va-mode="logmar" aria-pressed="false">LogMAR</button>
          <button type="button" class="oph-tab" data-va-mode="jaeger" aria-pressed="false">Jaeger</button>
        </div>

        <div class="calc-form" style="margin-top:1rem;">
          <div class="field-group" data-va-group="tenths" hidden>
            <label for="va-tenths" class="field-label">Tenths out of 10 (e.g., 9/10 = 0.90)</label>
            <div class="input-unit-row">
              <input id="va-tenths" type="text" inputmode="decimal" class="field-input" value="9" placeholder="e.g., 9">
              <span class="field-unit-select" style="display:flex;align-items:center;">/ 10</span>
            </div>
            <div class="presets" style="margin-top:0.55rem;">
              <span class="presets__label">Tenths:</span>
              <button type="button" class="preset-btn" data-va-tenths-preset="10">10/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="9">9/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="8">8/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="7">7/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="6">6/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="5">5/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="4">4/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="3">3/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="2">2/10</button>
              <button type="button" class="preset-btn" data-va-tenths-preset="1">1/10</button>
            </div>
          </div>

          <div class="field-group" data-va-group="snellen">
            <label for="va-den" class="field-label">Snellen fraction</label>
            <div class="oph-two-col">
              <input id="va-num" type="text" inputmode="decimal" class="field-input" value="20" aria-label="Snellen numerator">
              <input id="va-den" type="text" inputmode="decimal" class="field-input" value="20" aria-label="Snellen denominator">
            </div>
          </div>

          <div class="field-group" data-va-group="decimal" hidden>
            <label for="va-decimal" class="field-label">Decimal acuity</label>
            <input id="va-decimal" type="text" inputmode="decimal" class="field-input" value="1.00" placeholder="e.g., 0.90">
          </div>

          <div class="field-group" data-va-group="logmar" hidden>
            <label for="va-logmar" class="field-label">LogMAR value</label>
            <input id="va-logmar" type="text" inputmode="decimal" class="field-input" value="0.00" placeholder="e.g., 0.30">
          </div>

          <div class="field-group" data-va-group="jaeger" hidden>
            <label for="va-jaeger" class="field-label">Jaeger notation (near ~35–40 cm)</label>
            <select id="va-jaeger" class="oph-input-select">
              <option value="J1+">J1+ (≈ 20/20)</option>
              <option value="J1">J1 (≈ 20/25)</option>
              <option value="J2">J2 (≈ 20/30)</option>
              <option value="J3">J3 (≈ 20/40)</option>
              <option value="J4">J4 (≈ 20/45)</option>
              <option value="J5">J5 (≈ 20/50)</option>
              <option value="J6">J6 (≈ 20/60)</option>
              <option value="J7">J7 (≈ 20/70)</option>
              <option value="J8">J8 (≈ 20/80)</option>
              <option value="J10">J10 (≈ 20/100)</option>
              <option value="J12">J12 (≈ 20/125)</option>
              <option value="J14">J14 (≈ 20/160)</option>
              <option value="J16">J16 (≈ 20/200)</option>
            </select>
          </div>

          <p id="va-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Snellen presets:</span>
            <button type="button" class="preset-btn" data-va-preset="15">20/15</button>
            <button type="button" class="preset-btn" data-va-preset="20">20/20</button>
            <button type="button" class="preset-btn" data-va-preset="25">20/25</button>
            <button type="button" class="preset-btn" data-va-preset="40">20/40</button>
            <button type="button" class="preset-btn" data-va-preset="70">20/70</button>
            <button type="button" class="preset-btn" data-va-preset="100">20/100</button>
            <button type="button" class="preset-btn" data-va-preset="200">20/200</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Converted equivalents</span>
              <span id="va-badge" class="status-badge" data-status="normal">Normal vision</span>
            </div>
            <div class="oph-metric" style="margin-top:0.35rem;margin-bottom:0.55rem;border-color:var(--accent);background:var(--accent-soft);">
              <span class="oph-metric__label">Tenths (x/10 clinical scale)</span>
              <span id="va-out-tenths" class="oph-metric__val" style="font-size:1.5rem;">10/10</span>
            </div>
            <div class="oph-metrics-grid oph-metrics-grid--3">
              <div class="oph-metric"><span class="oph-metric__label">Snellen (ft)</span><span id="va-out-ft" class="oph-metric__val">20/20</span></div>
              <div class="oph-metric"><span class="oph-metric__label">Snellen (m)</span><span id="va-out-m" class="oph-metric__val">6/6</span></div>
              <div class="oph-metric"><span class="oph-metric__label">Decimal</span><span id="va-out-dec" class="oph-metric__val">1.00</span></div>
              <div class="oph-metric"><span class="oph-metric__label">LogMAR</span><span id="va-out-log" class="oph-metric__val">0.00</span></div>
              <div class="oph-metric"><span class="oph-metric__label">Approx. Jaeger</span><span id="va-out-jaeger" class="oph-metric__val">J1+</span></div>
              <div class="oph-metric"><span class="oph-metric__label">ETDRS / MAR</span><span class="oph-metric__val"><span id="va-out-etdrs">85 letters</span></span><span class="oph-metric__hint">MAR: <span id="va-out-mar">1.00′</span></span></div>
            </div>
          </div>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy conversions</span></button>
          </div>
        </div>
      </div>
    </section>

    <section class="panel" style="margin-top:1.5rem;" aria-label="Visual acuity conversion table">
      <h2 class="panel__title">Clinical equivalence chart (click any row to load)</h2>
      <div class="oph-table-wrap" style="margin-top:0.75rem;">
        <table class="oph-table">
          <thead>
            <tr><th>Tenths</th><th>Snellen (ft)</th><th>Snellen (m)</th><th>Decimal</th><th>LogMAR</th><th>Approx. Jaeger</th></tr>
          </thead>
          <tbody id="va-table-body"></tbody>
        </table>
      </div>
    </section>`,
      didactic: `<section>
        <h2>How are visual acuity scales converted?</h2>
        <p>All distance acuity notations express the same optical threshold: the minimum angle of resolution (MAR, in arcminutes).</p>
        <ul class="oph-steps-compact">
          <li><strong>Tenths (x/10):</strong> European and Latin American clinical notation equivalent to decimal acuity times 10 (e.g., <code>9/10 = 0.90 ≈ 20/22</code>, <code>10/10 = 1.00 = 20/20</code>).</li>
          <li><strong>Decimal:</strong> direct ratio of the Snellen fraction (e.g., <code>20/40 = 0.50</code>).</li>
          <li><strong>LogMAR:</strong> <code>−log₁₀(Decimal)</code> or <code>log₁₀(denominator / numerator)</code>. Lower numbers mean better vision (<code>0.00 = 20/20</code>).</li>
          <li><strong>Estimated ETDRS letters:</strong> <code>85 − 50 × LogMAR</code> (5 letters per 0.10 LogMAR line).</li>
          <li><strong>Jaeger:</strong> historic near-reading notation without universal standardization; values reflect typical 35–40 cm clinical equivalence.</li>
        </ul>
      </section>`
    }
  },

  // 2. Transposición de Cilindros y Equivalente Esférico
  {
    calcId: 'cylinder-transposition',
    group: 'optics',
    slugEs: 'transposicion-cilindros',
    slugEn: 'cylinder-transposition',
    es: {
      title: 'Transposición de Cilindros y Equivalente Esférico | CalcFisio',
      description: 'Pasá recetas ópticas entre cilindro positivo y negativo paso a paso, calculá el equivalente esférico y visualizá la cruz óptica en SVG.',
      breadcrumb: 'Transposición de cilindros',
      h1: 'Transposición de Cilindros y Equivalente Esférico',
      lead: 'Convertí entre notación de cilindro negativo (−) y positivo (+), obtené el equivalente esférico, la clasificación del astigmatismo y la cruz óptica.',
      disclaimer: 'Herramienta educativa para estudiantes de optometría y oftalmología. Verificá siempre la receta final antes de confeccionar lentes.',
      body: `<section class="calc-layout" aria-label="Transposición de cilindros">
      <div class="panel">
        <h2 class="panel__title">Receta de entrada</h2>
        <p class="panel__subtitle">Ingresá esfera, cilindro (con signo) y eje (1°–180°).</p>
        <div class="calc-form">
          <div class="oph-three-col">
            <div class="field-group">
              <label for="ct-sph" class="field-label">Esfera (D)</label>
              <input id="ct-sph" type="text" inputmode="decimal" class="field-input" value="-2.00">
            </div>
            <div class="field-group">
              <label for="ct-cyl" class="field-label">Cilindro (D)</label>
              <input id="ct-cyl" type="text" inputmode="decimal" class="field-input" value="-1.50">
            </div>
            <div class="field-group">
              <label for="ct-axis" class="field-label">Eje (°)</label>
              <input id="ct-axis" type="text" inputmode="numeric" class="field-input" value="180">
            </div>
          </div>
          <p id="ct-error" class="field-message field-message--error" role="alert" hidden></p>
          <div class="presets">
            <span class="presets__label">Ejemplos:</span>
            <button type="button" class="preset-btn" data-ct-preset="-2.00,-1.50,180">−2,00 −1,50 × 180</button>
            <button type="button" class="preset-btn" data-ct-preset="-3.50,1.50,90">−3,50 +1,50 × 90</button>
            <button type="button" class="preset-btn" data-ct-preset="1.25,-2.50,85">+1,25 −2,50 × 85</button>
            <button type="button" class="preset-btn" data-ct-preset="-1.00,0,180">Esférica</button>
          </div>
          <div class="form-actions">
            <button type="button" id="ct-swap" class="btn btn--secondary btn--sm">⇄ Intercambiar entrada / transpuesta</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head"><span class="result-card__label">Receta transpuesta</span></div>
            <div id="ct-out-rx" class="oph-rx-display">—</div>
          </div>

          <div class="oph-metrics-grid oph-metrics-grid--3">
            <div class="oph-metric"><span class="oph-metric__label">Equivalente esférico</span><span id="ct-out-se" class="oph-metric__val">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Orientación</span><span id="ct-out-orient" class="oph-metric__val" style="font-size:0.88rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Clasificación</span><span id="ct-out-class" class="oph-metric__val" style="font-size:0.84rem;">—</span></div>
          </div>

          <div class="formula-box">
            <div class="formula-box__title">Paso a paso</div>
            <ol id="ct-steps" class="oph-steps-compact"></ol>
          </div>

          <div class="oph-svg-stage oph-svg-stage--compact" id="ct-svg-wrap"></div>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar receta</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Regla de las 3 operaciones y equivalente esférico</h2>
        <p>Las recetas escritas en cilindro negativo (típico en optometría) y positivo (típico en oftalmología) representan exactamente la misma lente esferocilíndrica.</p>
        <ul class="oph-steps-compact">
          <li><strong>Nueva esfera:</strong> suma algebraica <code>Esf + Cil</code>.</li>
          <li><strong>Nuevo cilindro:</strong> misma magnitud con signo contrario (<code>−Cil</code>).</li>
          <li><strong>Nuevo eje:</strong> rotar 90° (sumar 90° si ≤ 90°, restar 90° si &gt; 90°).</li>
          <li><strong>Equivalente esférico (EE):</strong> <code>Esf + Cil / 2</code>. Corresponde a la potencia del círculo de mínima confusión.</li>
        </ul>
      </section>`
    },
    en: {
      title: 'Cylinder Transposition & Spherical Equivalent Calculator | CalcFisio',
      description: 'Transpose glasses prescriptions between plus and minus cylinder step by step, calculate spherical equivalent, and inspect the optical cross diagram.',
      breadcrumb: 'Cylinder transposition',
      h1: 'Cylinder Transposition & Spherical Equivalent',
      lead: 'Convert seamlessly between minus (−) and plus (+) cylinder notation, compute spherical equivalent, classify astigmatism, and view the optical cross.',
      disclaimer: 'Educational tool for optometry and ophthalmology learners. Always verify final prescriptions before dispensing lenses.',
      body: `<section class="calc-layout" aria-label="Cylinder transposition calculator">
      <div class="panel">
        <h2 class="panel__title">Input prescription</h2>
        <p class="panel__subtitle">Enter sphere, cylinder (with sign), and axis (1°–180°).</p>
        <div class="calc-form">
          <div class="oph-three-col">
            <div class="field-group">
              <label for="ct-sph" class="field-label">Sphere (D)</label>
              <input id="ct-sph" type="text" inputmode="decimal" class="field-input" value="-2.00">
            </div>
            <div class="field-group">
              <label for="ct-cyl" class="field-label">Cylinder (D)</label>
              <input id="ct-cyl" type="text" inputmode="decimal" class="field-input" value="-1.50">
            </div>
            <div class="field-group">
              <label for="ct-axis" class="field-label">Axis (°)</label>
              <input id="ct-axis" type="text" inputmode="numeric" class="field-input" value="180">
            </div>
          </div>
          <p id="ct-error" class="field-message field-message--error" role="alert" hidden></p>
          <div class="presets">
            <span class="presets__label">Examples:</span>
            <button type="button" class="preset-btn" data-ct-preset="-2.00,-1.50,180">−2.00 −1.50 × 180</button>
            <button type="button" class="preset-btn" data-ct-preset="-3.50,1.50,90">−3.50 +1.50 × 90</button>
            <button type="button" class="preset-btn" data-ct-preset="1.25,-2.50,85">+1.25 −2.50 × 85</button>
            <button type="button" class="preset-btn" data-ct-preset="-1.00,0,180">Spherical</button>
          </div>
          <div class="form-actions">
            <button type="button" id="ct-swap" class="btn btn--secondary btn--sm">⇄ Swap input / transposed</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head"><span class="result-card__label">Transposed prescription</span></div>
            <div id="ct-out-rx" class="oph-rx-display">—</div>
          </div>

          <div class="oph-metrics-grid oph-metrics-grid--3">
            <div class="oph-metric"><span class="oph-metric__label">Spherical equivalent</span><span id="ct-out-se" class="oph-metric__val">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Orientation</span><span id="ct-out-orient" class="oph-metric__val" style="font-size:0.88rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Classification</span><span id="ct-out-class" class="oph-metric__val" style="font-size:0.84rem;">—</span></div>
          </div>

          <div class="formula-box">
            <div class="formula-box__title">Step-by-step</div>
            <ol id="ct-steps" class="oph-steps-compact"></ol>
          </div>

          <div class="oph-svg-stage oph-svg-stage--compact" id="ct-svg-wrap"></div>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy prescription</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>3-step transposition rule & spherical equivalent</h2>
        <p>Minus-cylinder and plus-cylinder formats represent the exact same spherocylindrical lens written from opposite principal meridians.</p>
        <ul class="oph-steps-compact">
          <li><strong>New sphere:</strong> algebraic sum <code>Sphere + Cylinder</code>.</li>
          <li><strong>New cylinder:</strong> same power with inverted sign (<code>−Cylinder</code>).</li>
          <li><strong>New axis:</strong> rotate 90° (add 90° if ≤ 90°, subtract 90° if &gt; 90°).</li>
          <li><strong>Spherical equivalent (SE):</strong> <code>Sphere + Cylinder / 2</code>, placing the circle of least confusion on the retina.</li>
        </ul>
      </section>`
    }
  },

  // 3. Conversión de Distancia al Vértice
  {
    calcId: 'vertex-distance',
    group: 'optics',
    slugEs: 'distancia-vertice',
    slugEn: 'vertex-distance',
    es: {
      title: 'Calculadora de Distancia al Vértice (Gafas ↔ Lentes de Contacto) | CalcFisio',
      description: 'Calculá la compensación por distancia al vértice para graduaciones altas (±4,00 D o más) en lentes esféricas y esferocilíndricas.',
      breadcrumb: 'Distancia al vértice',
      h1: 'Conversión de Distancia al Vértice',
      lead: 'Indispensable para adaptar lentes de contacto en graduaciones ≥ ±4,00 D. Convierte ambos meridianos principales de recetas esféricas o esferocilíndricas.',
      disclaimer: 'Resultado óptico teórico. Confirmar siempre la potencia final con sobrerrefracción clínica sobre el ojo.',
      body: `<section class="calc-layout" aria-label="Calculadora de distancia al vértice">
      <div class="panel">
        <h2 class="panel__title">Datos de refracción</h2>
        <div class="oph-tabs" role="group" aria-label="Sentido de conversión">
          <button type="button" class="oph-tab" data-vd-dir="spec-to-cl" aria-pressed="true">Gafas → LC (12→0 mm)</button>
          <button type="button" class="oph-tab" data-vd-dir="cl-to-spec" aria-pressed="false">LC → Gafas (0→12 mm)</button>
          <button type="button" class="oph-tab" data-vd-dir="custom" aria-pressed="false">Personalizada</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="vd-dold" class="field-label">Distancia original d₁ (mm)</label>
              <input id="vd-dold" type="text" inputmode="decimal" class="field-input" value="12">
            </div>
            <div class="field-group">
              <label for="vd-dnew" class="field-label">Nueva distancia d₂ (mm)</label>
              <input id="vd-dnew" type="text" inputmode="decimal" class="field-input" value="0">
            </div>
          </div>

          <div class="oph-three-col">
            <div class="field-group">
              <label for="vd-sph" class="field-label">Esfera (D)</label>
              <input id="vd-sph" type="text" inputmode="decimal" class="field-input" value="-8.00">
            </div>
            <div class="field-group">
              <label for="vd-cyl" class="field-label">Cilindro (opc.)</label>
              <input id="vd-cyl" type="text" inputmode="decimal" class="field-input" value="-2.00">
            </div>
            <div class="field-group">
              <label for="vd-axis" class="field-label">Eje (°)</label>
              <input id="vd-axis" type="text" inputmode="numeric" class="field-input" value="180">
            </div>
          </div>
          <p id="vd-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Ejemplos:</span>
            <button type="button" class="preset-btn" data-vd-preset="-6.50,0,180">−6,50 esf</button>
            <button type="button" class="preset-btn" data-vd-preset="-9.00,-2.00,180">−9,00 −2,00 × 180</button>
            <button type="button" class="preset-btn" data-vd-preset="6.00,0,180">+6,00 esf</button>
            <button type="button" class="preset-btn" data-vd-preset="12.00,0,180">+12,00 esf</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head"><span class="result-card__label">Potencia exacta compensada</span></div>
            <div id="vd-out-exact" class="oph-rx-display">—</div>
          </div>

          <div class="oph-metrics-grid">
            <div class="oph-metric"><span class="oph-metric__label">Redondeo comercial (0,25 D)</span><span id="vd-out-rounded" class="oph-metric__val" style="font-size:0.98rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Cambio en esfera</span><span id="vd-out-diff" class="oph-metric__val">—</span></div>
          </div>

          <div class="formula-box">
            <div class="formula-box__title">Fórmula por meridianos · F₂ = F₁ / (1 − d × F₁)</div>
            <div id="vd-formula" class="formula-box__calc">—</div>
          </div>

          <p id="vd-note" class="clinical-note"></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar resultado</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>¿Por qué importa la distancia al vértice?</h2>
        <p>Las gafas suelen situarse a ~12 mm del ápex corneal, mientras que una lente de contacto apoya directamente sobre la córnea (<code>d = 0 mm</code>). En potencias ≥ ±4,00 D, el desplazamiento cambia el poder efectivo en el plano corneal:</p>
        <ul class="oph-steps-compact">
          <li><strong>Miopía alta (−):</strong> la lente de contacto necesita <em>menos</em> poder negativo (ej. −10,00 D en gafas ≈ −8,93 D en LC).</li>
          <li><strong>Hipermetropía alta (+):</strong> la lente de contacto necesita <em>más</em> poder positivo (ej. +10,00 D en gafas ≈ +11,36 D en LC).</li>
          <li><strong>Astigmatismo:</strong> se aplica la ecuación de distancia al vértice por separado a ambos meridianos principales (<code>Esf</code> y <code>Esf + Cil</code>) y luego se reconstruye el cilindro.</li>
        </ul>
      </section>`
    },
    en: {
      title: 'Vertex Distance Calculator (Glasses ↔ Contact Lens) | CalcFisio',
      description: 'Convert eyeglass prescriptions to contact lens power (and back) using vertex distance compensation for spherical and spherocylindrical Rx ≥ ±4.00 D.',
      breadcrumb: 'Vertex distance',
      h1: 'Vertex Distance Conversion',
      lead: 'Essential for contact lens fitting in prescriptions of ±4.00 D or higher. Compensates both principal meridians independently.',
      disclaimer: 'Theoretical optical conversion only. Always confirm final contact lens power with clinical over-refraction.',
      body: `<section class="calc-layout" aria-label="Vertex distance calculator">
      <div class="panel">
        <h2 class="panel__title">Refraction inputs</h2>
        <div class="oph-tabs" role="group" aria-label="Conversion direction">
          <button type="button" class="oph-tab" data-vd-dir="spec-to-cl" aria-pressed="true">Glasses → CL (12→0 mm)</button>
          <button type="button" class="oph-tab" data-vd-dir="cl-to-spec" aria-pressed="false">CL → Glasses (0→12 mm)</button>
          <button type="button" class="oph-tab" data-vd-dir="custom" aria-pressed="false">Custom</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="vd-dold" class="field-label">Original vertex d₁ (mm)</label>
              <input id="vd-dold" type="text" inputmode="decimal" class="field-input" value="12">
            </div>
            <div class="field-group">
              <label for="vd-dnew" class="field-label">New vertex d₂ (mm)</label>
              <input id="vd-dnew" type="text" inputmode="decimal" class="field-input" value="0">
            </div>
          </div>

          <div class="oph-three-col">
            <div class="field-group">
              <label for="vd-sph" class="field-label">Sphere (D)</label>
              <input id="vd-sph" type="text" inputmode="decimal" class="field-input" value="-8.00">
            </div>
            <div class="field-group">
              <label for="vd-cyl" class="field-label">Cylinder (opt.)</label>
              <input id="vd-cyl" type="text" inputmode="decimal" class="field-input" value="-2.00">
            </div>
            <div class="field-group">
              <label for="vd-axis" class="field-label">Axis (°)</label>
              <input id="vd-axis" type="text" inputmode="numeric" class="field-input" value="180">
            </div>
          </div>
          <p id="vd-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Examples:</span>
            <button type="button" class="preset-btn" data-vd-preset="-6.50,0,180">−6.50 sph</button>
            <button type="button" class="preset-btn" data-vd-preset="-9.00,-2.00,180">−9.00 −2.00 × 180</button>
            <button type="button" class="preset-btn" data-vd-preset="6.00,0,180">+6.00 sph</button>
            <button type="button" class="preset-btn" data-vd-preset="12.00,0,180">+12.00 sph</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head"><span class="result-card__label">Exact compensated power</span></div>
            <div id="vd-out-exact" class="oph-rx-display">—</div>
          </div>

          <div class="oph-metrics-grid">
            <div class="oph-metric"><span class="oph-metric__label">Commercial step (0.25 D)</span><span id="vd-out-rounded" class="oph-metric__val" style="font-size:0.98rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Sphere delta</span><span id="vd-out-diff" class="oph-metric__val">—</span></div>
          </div>

          <div class="formula-box">
            <div class="formula-box__title">Meridian formula · F₂ = F₁ / (1 − d × F₁)</div>
            <div id="vd-formula" class="formula-box__calc">—</div>
          </div>

          <p id="vd-note" class="clinical-note"></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy result</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Why does vertex distance matter?</h2>
        <p>Spectacles sit roughly 12 mm from the cornea, while contact lenses rest directly on the corneal surface (<code>d = 0 mm</code>). For powers ≥ ±4.00 D, shifting the lens changes its effective focal power:</p>
        <ul class="oph-steps-compact">
          <li><strong>High myopia (−):</strong> contact lenses require <em>less</em> minus power (e.g., −10.00 D glasses ≈ −8.93 D CL).</li>
          <li><strong>High hyperopia (+):</strong> contact lenses require <em>more</em> plus power (e.g., +10.00 D glasses ≈ +11.36 D CL).</li>
          <li><strong>Astigmatism:</strong> convert each principal meridian separately (<code>Sphere</code> and <code>Sphere + Cylinder</code>), then reconstruct the cylinder.</li>
        </ul>
      </section>`
    }
  },

  // 5. Ajuste de PIO por Paquimetría (CCT)
  {
    calcId: 'cct-iop',
    group: 'clinical',
    slugEs: 'pio-corregida-paquimetria',
    slugEn: 'cct-adjusted-iop',
    es: {
      title: 'Ajuste de Presión Intraocular (PIO) por Paquimetría (CCT) | CalcFisio',
      description: 'Calculá la PIO corregida por espesor corneal central (CCT) comparando Dresdner/Kohlhaas, Ehlers y Doughty & Zaman en tiempo real.',
      breadcrumb: 'PIO por paquimetría',
      h1: 'Ajuste de PIO por Paquimetría (CCT)',
      lead: 'Compará la presión intraocular estimada por Goldmann frente a tres fórmulas clásicas de corrección corneal: Dresdner/Kohlhaas (2006), Ehlers (1975) y Doughty (2000).',
      disclaimer: 'Las guías AAO y EGS advierten que las fórmulas lineales de corrección son solo orientativas. Documentá siempre la PIO original medida junto al CCT.',
      body: `<section class="calc-layout" aria-label="Calculadora de PIO por paquimetría">
      <div class="panel">
        <h2 class="panel__title">Datos de tonometría</h2>
        <div class="oph-tabs" role="group" aria-label="Fórmula principal">
          <button type="button" class="oph-tab" data-iop-formula="dresdner" aria-pressed="true">Dresdner / Kohlhaas</button>
          <button type="button" class="oph-tab" data-iop-formula="ehlers" aria-pressed="false">Ehlers</button>
          <button type="button" class="oph-tab" data-iop-formula="doughty" aria-pressed="false">Doughty</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="iop-val" class="field-label">PIO medida (Goldmann)</label>
              <div class="input-unit-row">
                <input id="iop-val" type="text" inputmode="decimal" class="field-input" value="18">
                <span class="field-unit-static">mmHg</span>
              </div>
            </div>
            <div class="field-group">
              <label for="iop-cct" class="field-label">Paquimetría (CCT)</label>
              <div class="input-unit-row">
                <input id="iop-cct" type="text" inputmode="numeric" class="field-input" value="500">
                <span class="field-unit-static">µm</span>
              </div>
            </div>
          </div>
          <p id="iop-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Casos típicos:</span>
            <button type="button" class="preset-btn" data-iop-preset="18,500">Fina (500 µm)</button>
            <button type="button" class="preset-btn" data-iop-preset="16,550">Promedio (550 µm)</button>
            <button type="button" class="preset-btn" data-iop-preset="24,620">Gruesa (620 µm)</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">PIO ajustada estimada</span>
              <span id="iop-badge" class="status-badge" data-status="normal">—</span>
            </div>
            <div class="result-card__value-row">
              <span id="iop-out-val" class="result-value">—</span>
              <span class="result-unit">mmHg</span>
            </div>
            <p class="result-ref">Ajuste aplicado: <strong id="iop-out-delta">—</strong> · <span id="iop-cct-class">—</span></p>
          </div>

          <div class="oph-table-wrap">
            <table class="oph-table">
              <thead><tr><th>Fórmula</th><th>CCT ref.</th><th>ΔPIO</th><th>PIO ajustada</th></tr></thead>
              <tbody id="iop-table-body"></tbody>
            </table>
          </div>

          <p id="iop-note" class="clinical-note clinical-note--warning"></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar comparación</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Ecuaciones clásicas de corrección corneal</h2>
        <ul class="oph-steps-compact">
          <li><strong>Dresdner / Kohlhaas (2006):</strong> <code>ΔPIO = −0,0423 × CCT + 23,28</code> (~1 mmHg cada 25 µm respecto a 550 µm).</li>
          <li><strong>Ehlers (1975):</strong> <code>ΔPIO = 0,071 × (545 − CCT)</code> (±0,71 mmHg cada 10 µm).</li>
          <li><strong>Doughty &amp; Zaman (2000):</strong> <code>ΔPIO = 0,05 × (545 − CCT)</code> (±2,5 mmHg cada 50 µm).</li>
        </ul>
      </section>`
    },
    en: {
      title: 'CCT-Adjusted IOP Calculator (Dresdner, Ehlers, Doughty) | CalcFisio',
      description: 'Estimate pachymetry-adjusted intraocular pressure comparing Dresdner/Kohlhaas (2006), Ehlers (1975), and Doughty & Zaman (2000) formulas.',
      breadcrumb: 'CCT-adjusted IOP',
      h1: 'CCT-Adjusted Intraocular Pressure (IOP)',
      lead: 'Compare Goldmann applanation IOP across three classic pachymetry adjustment formulas: Dresdner/Kohlhaas (2006), Ehlers (1975), and Doughty (2000).',
      disclaimer: 'AAO and EGS guidelines emphasize that linear CCT correction formulas are approximate only. Always record raw GAT IOP alongside CCT.',
      body: `<section class="calc-layout" aria-label="CCT-adjusted IOP calculator">
      <div class="panel">
        <h2 class="panel__title">Tonometry inputs</h2>
        <div class="oph-tabs" role="group" aria-label="Primary formula">
          <button type="button" class="oph-tab" data-iop-formula="dresdner" aria-pressed="true">Dresdner / Kohlhaas</button>
          <button type="button" class="oph-tab" data-iop-formula="ehlers" aria-pressed="false">Ehlers</button>
          <button type="button" class="oph-tab" data-iop-formula="doughty" aria-pressed="false">Doughty</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="iop-val" class="field-label">Measured GAT IOP</label>
              <div class="input-unit-row">
                <input id="iop-val" type="text" inputmode="decimal" class="field-input" value="18">
                <span class="field-unit-static">mmHg</span>
              </div>
            </div>
            <div class="field-group">
              <label for="iop-cct" class="field-label">Pachymetry (CCT)</label>
              <div class="input-unit-row">
                <input id="iop-cct" type="text" inputmode="numeric" class="field-input" value="500">
                <span class="field-unit-static">µm</span>
              </div>
            </div>
          </div>
          <p id="iop-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Examples:</span>
            <button type="button" class="preset-btn" data-iop-preset="18,500">Thin (500 µm)</button>
            <button type="button" class="preset-btn" data-iop-preset="16,550">Average (550 µm)</button>
            <button type="button" class="preset-btn" data-iop-preset="24,620">Thick (620 µm)</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Estimated adjusted IOP</span>
              <span id="iop-badge" class="status-badge" data-status="normal">—</span>
            </div>
            <div class="result-card__value-row">
              <span id="iop-out-val" class="result-value">—</span>
              <span class="result-unit">mmHg</span>
            </div>
            <p class="result-ref">Adjustment: <strong id="iop-out-delta">—</strong> · <span id="iop-cct-class">—</span></p>
          </div>

          <div class="oph-table-wrap">
            <table class="oph-table">
              <thead><tr><th>Formula</th><th>Ref. CCT</th><th>ΔIOP</th><th>Adjusted IOP</th></tr></thead>
              <tbody id="iop-table-body"></tbody>
            </table>
          </div>

          <p id="iop-note" class="clinical-note clinical-note--warning"></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy comparison</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Classic corneal thickness formulas</h2>
        <ul class="oph-steps-compact">
          <li><strong>Dresdner / Kohlhaas (2006):</strong> <code>ΔIOP = −0.0423 × CCT + 23.28</code> (~1 mmHg per 25 µm from 550 µm).</li>
          <li><strong>Ehlers (1975):</strong> <code>ΔIOP = 0.071 × (545 − CCT)</code> (±0.71 mmHg per 10 µm).</li>
          <li><strong>Doughty &amp; Zaman (2000):</strong> <code>ΔIOP = 0.05 × (545 − CCT)</code> (±2.5 mmHg per 50 µm).</li>
        </ul>
      </section>`
    }
  },

  // 6. Estadificación de Glaucoma (HPA)
  {
    calcId: 'glaucoma-hpa',
    group: 'clinical',
    slugEs: 'estadificacion-glaucoma-hpa',
    slugEn: 'glaucoma-staging-hpa',
    es: {
      title: 'Estadificación de Glaucoma (Hodapp-Parrish-Anderson) | CalcFisio',
      description: 'Clasificá la severidad del daño glaucomatoso en el campo visual (leve, moderado o avanzado) según MD, puntos del patrón y 5° centrales.',
      breadcrumb: 'Glaucoma (HPA)',
      h1: 'Estadificación de Glaucoma (Hodapp-Parrish-Anderson)',
      lead: 'Evaluá los 4 criterios de Hodapp-Parrish-Anderson en campimetría 24-2 o 30-2: MD, puntos <5 % y <1 % en desviación patrón y sensibilidad en los 5° centrales.',
      disclaimer: 'Aplica a campos visuales confiables con daño glaucomatoso establecido. No reemplaza la evaluación clínica ni estructural (OCT).',
      body: `<section class="calc-layout" aria-label="Estadificación de glaucoma HPA">
      <div class="panel">
        <h2 class="panel__title">Datos del campo visual</h2>
        <div class="oph-tabs" role="group" aria-label="Programa campimétrico">
          <button type="button" class="oph-tab" data-hpa-prog="24-2" aria-pressed="true">24-2 (52 pts)</button>
          <button type="button" class="oph-tab" data-hpa-prog="30-2" aria-pressed="false">30-2 (76 pts)</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="hpa-md" class="field-label">MD (dB)</label>
              <input id="hpa-md" type="text" inputmode="decimal" class="field-input" value="-3.2">
            </div>
            <div class="field-group">
              <label for="hpa-psd" class="field-label">PSD (dB, opc.)</label>
              <input id="hpa-psd" type="text" inputmode="decimal" class="field-input" value="3.1">
            </div>
            <div class="field-group">
              <label for="hpa-p5" class="field-label">Puntos p &lt; 5% (DP)</label>
              <input id="hpa-p5" type="text" inputmode="numeric" class="field-input" value="6">
            </div>
            <div class="field-group">
              <label for="hpa-p1" class="field-label">Puntos p &lt; 1% (DP)</label>
              <input id="hpa-p1" type="text" inputmode="numeric" class="field-input" value="2">
            </div>
          </div>

          <div class="field-group">
            <span class="field-label">Puntos dentro de los 5° centrales</span>
            <div class="oph-checklist">
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="none" checked><div><strong>Ningún punto &lt; 15 dB</strong><span>Fijación central preservada</span></div></label>
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="one_hemi_lt15"><div><strong>&lt; 15 dB en 1 hemicampo</strong><span>Sube al menos a Moderado</span></div></label>
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="both_hemi_lt15"><div><strong>&lt; 15 dB en ambos hemicampos</strong><span>Clasifica como Avanzado / Severo</span></div></label>
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="any_le0"><div><strong>Cualquier punto ≤ 0 dB</strong><span>Clasifica como Avanzado / Severo</span></div></label>
            </div>
          </div>

          <p id="hpa-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Casos:</span>
            <button type="button" class="preset-btn" data-hpa-preset="early">Leve</button>
            <button type="button" class="preset-btn" data-hpa-preset="moderate">Moderado</button>
            <button type="button" class="preset-btn" data-hpa-preset="severe">Severo</button>
            <button type="button" class="preset-btn" data-hpa-preset="central_trap">MD leve + 0 dB central</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Estadio HPA</span>
              <span id="hpa-badge" class="status-badge" data-status="normal">Leve / Temprano</span>
            </div>
            <div id="hpa-out-stage" class="oph-rx-display">—</div>
            <p id="hpa-drivers" class="result-ref">—</p>
          </div>

          <div class="oph-table-wrap">
            <table class="oph-table">
              <thead><tr><th>Criterio</th><th>Valor</th><th>Estadio</th></tr></thead>
              <tbody id="hpa-table-body"></tbody>
            </table>
          </div>

          <p id="hpa-psd-note" class="clinical-note" hidden></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar estadio</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Regla del criterio más severo</h2>
        <p>En la clasificación de Hodapp-Parrish-Anderson el estadio final siempre corresponde al <strong>peor criterio presente</strong>. Un campo visual con MD leve (−4,0 dB) pero con un único punto ≤ 0 dB dentro de los 5° centrales se estadifica como <strong>Avanzado / Severo</strong> por amenaza directa a la fijación.</p>
      </section>`
    },
    en: {
      title: 'Glaucoma Staging Calculator (Hodapp-Parrish-Anderson) | CalcFisio',
      description: 'Classify visual field glaucoma severity (Early, Moderate, Severe) using Hodapp-Parrish-Anderson criteria for 24-2 and 30-2 perimetry.',
      breadcrumb: 'Glaucoma (HPA)',
      h1: 'Glaucoma Staging (Hodapp-Parrish-Anderson)',
      lead: 'Evaluate all 4 HPA criteria on 24-2 or 30-2 visual fields: MD, pattern deviation points (<5% and <1%), and central 5° fixation sensitivity.',
      disclaimer: 'Intended for reliable visual fields with confirmed glaucoma. Always interpret alongside optic nerve exam and OCT RNFL.',
      body: `<section class="calc-layout" aria-label="HPA glaucoma staging calculator">
      <div class="panel">
        <h2 class="panel__title">Visual field parameters</h2>
        <div class="oph-tabs" role="group" aria-label="Test pattern">
          <button type="button" class="oph-tab" data-hpa-prog="24-2" aria-pressed="true">24-2 (52 pts)</button>
          <button type="button" class="oph-tab" data-hpa-prog="30-2" aria-pressed="false">30-2 (76 pts)</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="hpa-md" class="field-label">MD (dB)</label>
              <input id="hpa-md" type="text" inputmode="decimal" class="field-input" value="-3.2">
            </div>
            <div class="field-group">
              <label for="hpa-psd" class="field-label">PSD (dB, opt.)</label>
              <input id="hpa-psd" type="text" inputmode="decimal" class="field-input" value="3.1">
            </div>
            <div class="field-group">
              <label for="hpa-p5" class="field-label">Points p &lt; 5% (PD)</label>
              <input id="hpa-p5" type="text" inputmode="numeric" class="field-input" value="6">
            </div>
            <div class="field-group">
              <label for="hpa-p1" class="field-label">Points p &lt; 1% (PD)</label>
              <input id="hpa-p1" type="text" inputmode="numeric" class="field-input" value="2">
            </div>
          </div>

          <div class="field-group">
            <span class="field-label">Central 5° sensitivity points</span>
            <div class="oph-checklist">
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="none" checked><div><strong>No point &lt; 15 dB</strong><span>Central fixation spared</span></div></label>
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="one_hemi_lt15"><div><strong>&lt; 15 dB in 1 hemifield</strong><span>At least Moderate</span></div></label>
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="both_hemi_lt15"><div><strong>&lt; 15 dB in both hemifields</strong><span>Classifies as Severe</span></div></label>
              <label class="oph-check-item"><input type="radio" name="hpa-c5" value="any_le0"><div><strong>Any point ≤ 0 dB</strong><span>Classifies as Severe</span></div></label>
            </div>
          </div>

          <p id="hpa-error" class="field-message field-message--error" role="alert" hidden></p>

          <div class="presets">
            <span class="presets__label">Examples:</span>
            <button type="button" class="preset-btn" data-hpa-preset="early">Early</button>
            <button type="button" class="preset-btn" data-hpa-preset="moderate">Moderate</button>
            <button type="button" class="preset-btn" data-hpa-preset="severe">Severe</button>
            <button type="button" class="preset-btn" data-hpa-preset="central_trap">Mild MD + 0 dB central</button>
          </div>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">HPA Stage</span>
              <span id="hpa-badge" class="status-badge" data-status="normal">Early</span>
            </div>
            <div id="hpa-out-stage" class="oph-rx-display">—</div>
            <p id="hpa-drivers" class="result-ref">—</p>
          </div>

          <div class="oph-table-wrap">
            <table class="oph-table">
              <thead><tr><th>Criterion</th><th>Value</th><th>Stage</th></tr></thead>
              <tbody id="hpa-table-body"></tbody>
            </table>
          </div>

          <p id="hpa-psd-note" class="clinical-note" hidden></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy staging</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Worst-criterion rule</h2>
        <p>Under Hodapp-Parrish-Anderson staging, the final category is always dictated by the <strong>most severe criterion present</strong>. Even a mild MD (−4.0 dB) with a single central 5° point ≤ 0 dB is staged as <strong>Severe</strong> due to fixation threat.</p>
      </section>`
    }
  },

  // 7. Dosis de Hidroxicloroquina (Clínica Médica)
  {
    calcId: 'hcq-dosing',
    specialty: 'clin',
    group: 'clinical',
    slugEs: 'dosis-hidroxicloroquina',
    slugEn: 'hydroxychloroquine-dosing',
    es: {
      title: 'Calculadora de Dosis de Hidroxicloroquina (AAO 2016 vs Ideal) | CalcFisio',
      description: 'Calculá la dosis diaria de hidroxicloroquina por peso real (AAO 2016 ≤ 5 mg/kg) vs peso ideal Devine (2011 ≤ 6,5 mg/kg) y esquema semanal de 200 mg.',
      breadcrumb: 'Hidroxicloroquina',
      h1: 'Calculadora de Dosis de Hidroxicloroquina',
      lead: 'Evaluá riesgo de toxicidad retiniana comparando el criterio AAO 2016 (peso real ≤ 5,0 mg/kg/día) frente a AAO 2011 (peso ideal Devine ≤ 6,5 mg/kg/día) con pauta semanal en comprimidos de 200 mg.',
      disclaimer: 'Coordiná cualquier modificación de dosis con reumatología o el médico prescriptor. Herramienta de apoyo educativo y tamizaje.',
      body: `<section class="calc-layout" aria-label="Calculadora de dosis de hidroxicloroquina">
      <div class="panel">
        <h2 class="panel__title">Datos antropométricos y pauta</h2>
        <div class="oph-tabs" role="group" aria-label="Sexo biológico (Devine)">
          <button type="button" class="oph-tab" data-hcq-sex="female" aria-pressed="true">Femenino</button>
          <button type="button" class="oph-tab" data-hcq-sex="male" aria-pressed="false">Masculino</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="hcq-weight" class="field-label">Peso real</label>
              <div class="input-unit-row">
                <input id="hcq-weight" type="text" inputmode="decimal" class="field-input" value="62">
                <select id="hcq-weight-unit" class="field-unit-select" aria-label="Unidad de peso"><option value="kg" selected>kg</option><option value="lb">lb</option></select>
              </div>
            </div>
            <div class="field-group">
              <label for="hcq-height" class="field-label">Estatura</label>
              <div class="input-unit-row">
                <input id="hcq-height" type="text" inputmode="decimal" class="field-input" value="162">
                <select id="hcq-height-unit" class="field-unit-select" aria-label="Unidad de estatura"><option value="cm" selected>cm</option><option value="in">in</option></select>
              </div>
            </div>
            <div class="field-group">
              <label for="hcq-dose" class="field-label">Dosis diaria actual (mg)</label>
              <input id="hcq-dose" type="text" inputmode="decimal" class="field-input" value="400">
            </div>
            <div class="field-group">
              <label for="hcq-years" class="field-label">Duración (años)</label>
              <input id="hcq-years" type="text" inputmode="decimal" class="field-input" value="3">
            </div>
          </div>

          <div class="presets">
            <span class="presets__label">Dosis habituales:</span>
            <button type="button" class="preset-btn" data-hcq-dose="200">200 mg</button>
            <button type="button" class="preset-btn" data-hcq-dose="300">300 mg</button>
            <button type="button" class="preset-btn" data-hcq-dose="400">400 mg</button>
          </div>

          <div class="field-group">
            <span class="field-label">Factores de riesgo mayores (AAO 2016)</span>
            <div class="oph-checklist">
              <label class="oph-check-item"><input id="hcq-rf-renal" type="checkbox"><div><strong>Enfermedad renal crónica</strong><span>TFG reducida disminuye depuración</span></div></label>
              <label class="oph-check-item"><input id="hcq-rf-tamoxifen" type="checkbox"><div><strong>Tamoxifeno concomitante</strong><span>Aumenta riesgo ~5 veces</span></div></label>
              <label class="oph-check-item"><input id="hcq-rf-macula" type="checkbox"><div><strong>Maculopatía previa</strong><span>Dificulta detección y eleva riesgo</span></div></label>
            </div>
          </div>
          <p id="hcq-error" class="field-message field-message--error" role="alert" hidden></p>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Evaluación de riesgo retiniano</span>
              <span id="hcq-risk-badge" class="status-badge" data-status="normal">—</span>
            </div>
            <div class="oph-metrics-grid" style="margin-top:0.5rem;">
              <div class="oph-metric"><span class="oph-metric__label">AAO 2016 (Peso real ≤ 5,0)</span><span id="hcq-out-abw" class="oph-metric__val">—</span><span class="oph-metric__hint">Máx.: <span id="hcq-out-abw-max">—</span></span></div>
              <div class="oph-metric"><span class="oph-metric__label">AAO 2011 (Peso ideal ≤ 6,5)</span><span id="hcq-out-ibw" class="oph-metric__val">—</span><span class="oph-metric__hint">PI <span id="hcq-out-ibw-val">—</span> · Máx. <span id="hcq-out-ibw-max">—</span></span></div>
            </div>
          </div>

          <div id="hcq-out-schedule" class="oph-schedule-box">—</div>

          <div class="oph-metrics-grid">
            <div class="oph-metric"><span class="oph-metric__label">Dosis acumulada aprox.</span><span id="hcq-out-cum" class="oph-metric__val">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Referencia</span><span class="oph-metric__val" style="font-size:0.86rem;">AAO 2016</span><span class="oph-metric__hint">CV 10-2 + OCT-SD</span></div>
          </div>

          <p id="hcq-out-screen" class="clinical-note"></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar resumen</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>¿Peso real o peso ideal?</h2>
        <p>Las guías <strong>AAO 2016</strong> recomiendan calcular la hidroxicloroquina sobre <strong>peso real (≤ 5,0 mg/kg/día)</strong> porque predice mejor el riesgo de retinopatía que el peso ideal. La fórmula de Devine (<code>50 / 45,5 + 2,3 × [pulgadas − 60]</code>) se mantiene visible a fines comparativos con la guía previa de 2011 (≤ 6,5 mg/kg/día).</p>
      </section>`
    },
    en: {
      title: 'Hydroxychloroquine Dosing Calculator (AAO 2016 vs IBW) | CalcFisio',
      description: 'Calculate hydroxychloroquine retinal toxicity risk by actual body weight (AAO 2016 ≤ 5 mg/kg/day) vs ideal body weight (Devine ≤ 6.5 mg/kg/day) with weekly 200 mg regimen.',
      breadcrumb: 'Hydroxychloroquine',
      h1: 'Hydroxychloroquine Retinal Toxicity Dosing',
      lead: 'Compare AAO 2016 actual body weight dosing (≤ 5.0 mg/kg/day) against AAO 2011 Devine ideal body weight (≤ 6.5 mg/kg/day) with a practical weekly 200 mg tablet schedule.',
      disclaimer: 'Coordinate any dose adjustment with rheumatology or the prescribing physician. Educational screening aid only.',
      body: `<section class="calc-layout" aria-label="Hydroxychloroquine dosing calculator">
      <div class="panel">
        <h2 class="panel__title">Patient measurements & regimen</h2>
        <div class="oph-tabs" role="group" aria-label="Biological sex (Devine)">
          <button type="button" class="oph-tab" data-hcq-sex="female" aria-pressed="true">Female</button>
          <button type="button" class="oph-tab" data-hcq-sex="male" aria-pressed="false">Male</button>
        </div>

        <div class="calc-form" style="margin-top:0.85rem;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="hcq-weight" class="field-label">Actual weight</label>
              <div class="input-unit-row">
                <input id="hcq-weight" type="text" inputmode="decimal" class="field-input" value="62">
                <select id="hcq-weight-unit" class="field-unit-select" aria-label="Weight unit"><option value="kg" selected>kg</option><option value="lb">lb</option></select>
              </div>
            </div>
            <div class="field-group">
              <label for="hcq-height" class="field-label">Height</label>
              <div class="input-unit-row">
                <input id="hcq-height" type="text" inputmode="decimal" class="field-input" value="162">
                <select id="hcq-height-unit" class="field-unit-select" aria-label="Height unit"><option value="cm" selected>cm</option><option value="in">in</option></select>
              </div>
            </div>
            <div class="field-group">
              <label for="hcq-dose" class="field-label">Current daily dose (mg)</label>
              <input id="hcq-dose" type="text" inputmode="decimal" class="field-input" value="400">
            </div>
            <div class="field-group">
              <label for="hcq-years" class="field-label">Duration (years)</label>
              <input id="hcq-years" type="text" inputmode="decimal" class="field-input" value="3">
            </div>
          </div>

          <div class="presets">
            <span class="presets__label">Common doses:</span>
            <button type="button" class="preset-btn" data-hcq-dose="200">200 mg</button>
            <button type="button" class="preset-btn" data-hcq-dose="300">300 mg</button>
            <button type="button" class="preset-btn" data-hcq-dose="400">400 mg</button>
          </div>

          <div class="field-group">
            <span class="field-label">Major risk factors (AAO 2016)</span>
            <div class="oph-checklist">
              <label class="oph-check-item"><input id="hcq-rf-renal" type="checkbox"><div><strong>Renal disease</strong><span>Reduced eGFR decreases drug clearance</span></div></label>
              <label class="oph-check-item"><input id="hcq-rf-tamoxifen" type="checkbox"><div><strong>Concomitant tamoxifen</strong><span>Increases toxicity risk ~5×</span></div></label>
              <label class="oph-check-item"><input id="hcq-rf-macula" type="checkbox"><div><strong>Pre-existing maculopathy</strong><span>Raises risk &amp; masks early changes</span></div></label>
            </div>
          </div>
          <p id="hcq-error" class="field-message field-message--error" role="alert" hidden></p>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Retinal toxicity risk tier</span>
              <span id="hcq-risk-badge" class="status-badge" data-status="normal">—</span>
            </div>
            <div class="oph-metrics-grid" style="margin-top:0.5rem;">
              <div class="oph-metric"><span class="oph-metric__label">AAO 2016 (ABW ≤ 5.0)</span><span id="hcq-out-abw" class="oph-metric__val">—</span><span class="oph-metric__hint">Max: <span id="hcq-out-abw-max">—</span></span></div>
              <div class="oph-metric"><span class="oph-metric__label">AAO 2011 (IBW ≤ 6.5)</span><span id="hcq-out-ibw" class="oph-metric__val">—</span><span class="oph-metric__hint">IBW <span id="hcq-out-ibw-val">—</span> · Max <span id="hcq-out-ibw-max">—</span></span></div>
            </div>
          </div>

          <div id="hcq-out-schedule" class="oph-schedule-box">—</div>

          <div class="oph-metrics-grid">
            <div class="oph-metric"><span class="oph-metric__label">Est. cumulative dose</span><span id="hcq-out-cum" class="oph-metric__val">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Guideline</span><span class="oph-metric__val" style="font-size:0.86rem;">AAO 2016</span><span class="oph-metric__hint">10-2 VF + SD-OCT</span></div>
          </div>

          <p id="hcq-out-screen" class="clinical-note"></p>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy summary</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Actual body weight vs ideal body weight</h2>
        <p><strong>AAO 2016 guidelines</strong> recommend capping hydroxychloroquine at <strong>≤ 5.0 mg/kg/day of actual body weight (ABW)</strong>, which predicts retinal toxicity risk better than ideal weight. The Devine IBW equation (<code>50 / 45.5 + 2.3 × [inches − 60]</code>) is displayed alongside for comparison with the 2011 guideline (≤ 6.5 mg/kg/day).</p>
      </section>`
    }
  },

  // 8. Esquema de Descenso de Corticoides Tópicos
  {
    calcId: 'steroid-taper',
    group: 'clinical',
    printable: true,
    slugEs: 'descenso-corticoides-topicos',
    slugEn: 'steroid-taper-schedule',
    es: {
      title: 'Esquema de Descenso (Taper) de Corticoides Tópicos Imprimible | CalcFisio',
      description: 'Generá el calendario con fechas exactas para el descenso de gotas de corticoides oculares listo para imprimir o copiar al paciente.',
      breadcrumb: 'Descenso de corticoides',
      h1: 'Esquema de Descenso de Corticoides Tópicos',
      lead: 'Elegí el colirio, el ojo, la frecuencia inicial y la duración por escalón para obtener un calendario exacto listo para imprimir o copiar.',
      disclaimer: 'La velocidad del descenso depende del cuadro clínico, respuesta inflamatoria y presión intraocular. Ajustar siempre según criterio médico.',
      body: `<section class="calc-layout" aria-label="Generador de esquema de descenso de corticoides">
      <div class="panel">
        <h2 class="panel__title">Configurar pauta</h2>
        <div class="calc-form">
          <div class="field-group">
            <label for="st-drug" class="field-label">Corticoide tópico</label>
            <select id="st-drug" class="oph-input-select">
              <option value="Acetato de prednisolona 1%">Acetato de prednisolona 1%</option>
              <option value="Dexametasona 0,1%">Dexametasona 0,1%</option>
              <option value="Loteprednol etabonato 0,5%">Loteprednol etabonato 0,5%</option>
              <option value="Fluorometolona 0,1%">Fluorometolona 0,1%</option>
              <option value="Difluprednato 0,05%">Difluprednato 0,05%</option>
              <option value="custom">Otro (personalizado)…</option>
            </select>
            <input id="st-drug-custom" type="text" class="field-input" placeholder="Escribí el nombre del colirio" hidden style="margin-top:0.5rem;">
          </div>

          <div class="field-group">
            <span class="field-label">Ojo a tratar</span>
            <div class="oph-tabs" role="group" aria-label="Ojo">
              <button type="button" class="oph-tab" data-st-eye="OD" aria-pressed="true">OD</button>
              <button type="button" class="oph-tab" data-st-eye="OI" aria-pressed="false">OI</button>
              <button type="button" class="oph-tab" data-st-eye="AO" aria-pressed="false">AO (ambos)</button>
            </div>
          </div>

          <div class="field-group">
            <label for="st-freq" class="field-label">Frecuencia inicial</label>
            <select id="st-freq" class="oph-input-select">
              <option value="q1h">Cada 1 hora (despierto)</option>
              <option value="q2h">Cada 2 horas (despierto)</option>
              <option value="q4h">6×/día (c/4 hs)</option>
              <option value="qid" selected>4×/día (c/6 hs)</option>
              <option value="tid">3×/día (c/8 hs)</option>
              <option value="bid">2×/día (c/12 hs)</option>
              <option value="qd">1×/día (c/24 hs)</option>
            </select>
          </div>

          <div class="oph-two-col">
            <div class="field-group">
              <label for="st-step-days" class="field-label">Días por escalón</label>
              <input id="st-step-days" type="text" inputmode="numeric" class="field-input" value="7">
            </div>
            <div class="field-group">
              <label for="st-date" class="field-label">Fecha de inicio</label>
              <input id="st-date" type="date" class="oph-inline-date">
            </div>
          </div>

          <div class="presets">
            <span class="presets__label">Duración:</span>
            <button type="button" class="preset-btn" data-st-days="3">3 días</button>
            <button type="button" class="preset-btn" data-st-days="5">5 días</button>
            <button type="button" class="preset-btn" data-st-days="7">1 semana</button>
            <button type="button" class="preset-btn" data-st-days="14">2 semanas</button>
          </div>

          <label class="oph-check-item">
            <input id="st-qod" type="checkbox">
            <div><strong>Agregar escalón final día por medio</strong><span>1 gota cada 48 h al final del descenso</span></div>
          </label>
          <p id="st-error" class="field-message field-message--error" role="alert" hidden></p>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="oph-taper-print-header">
          <h2 id="st-print-title">Esquema de Descenso de Corticoide Tópico</h2>
          <p id="st-print-meta">—</p>
        </div>

        <div class="results-stack">
          <div class="oph-metrics-grid oph-metrics-grid--3">
            <div class="oph-metric"><span class="oph-metric__label">Rango de fechas</span><span id="st-summary" class="oph-metric__val" style="font-size:0.86rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Duración total</span><span id="st-total-days" class="oph-metric__val" style="font-size:0.9rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Frascos estimados</span><span id="st-bottles" class="oph-metric__val" style="font-size:0.9rem;">—</span></div>
          </div>

          <div class="oph-table-wrap">
            <table class="oph-table">
              <thead><tr><th>#</th><th>Frecuencia</th><th>Fechas</th><th>Días</th><th style="text-align:center;">Listo</th></tr></thead>
              <tbody id="st-table-body"></tbody>
            </table>
          </div>

          <div class="action-row no-print">
            <button type="button" id="st-print" class="btn btn--primary">Imprimir esquema</button>
            <button type="button" id="copy-result" class="btn btn--secondary"><span data-copy-label>Copiar texto</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Consejos prácticos al entregar el calendario</h2>
        <p>El cálculo estima ~95–100 gotas por frasco estándar de 5 mL (multiplicando por 2 si el esquema es bilateral). Recordá indicar al paciente agitar bien las suspensiones (como prednisolona o fluorometolona) antes de instilar y consultar de inmediato ante dolor, visión borrosa o enrojecimiento en aumento.</p>
      </section>`
    },
    en: {
      title: 'Topical Steroid Taper Schedule Generator (Printable) | CalcFisio',
      description: 'Generate a dated ophthalmic corticosteroid drop taper calendar ready to print or copy for patients, including estimated 5 mL bottle count.',
      breadcrumb: 'Steroid taper',
      h1: 'Topical Steroid Taper Schedule Generator',
      lead: 'Select the drop, eye, starting frequency, and step duration to generate a clear dated calendar ready to print or copy.',
      disclaimer: 'Taper speed depends on diagnosis, inflammation severity, and IOP response. Always tailor to the individual patient.',
      body: `<section class="calc-layout" aria-label="Topical steroid taper generator">
      <div class="panel">
        <h2 class="panel__title">Configure regimen</h2>
        <div class="calc-form">
          <div class="field-group">
            <label for="st-drug" class="field-label">Topical corticosteroid</label>
            <select id="st-drug" class="oph-input-select">
              <option value="Prednisolone acetate 1%">Prednisolone acetate 1%</option>
              <option value="Dexamethasone 0.1%">Dexamethasone 0.1%</option>
              <option value="Loteprednol etabonate 0.5%">Loteprednol etabonate 0.5%</option>
              <option value="Fluorometholone 0.1%">Fluorometholone 0.1%</option>
              <option value="Difluprednate 0.05%">Difluprednate 0.05%</option>
              <option value="custom">Other (custom)…</option>
            </select>
            <input id="st-drug-custom" type="text" class="field-input" placeholder="Enter drop name" hidden style="margin-top:0.5rem;">
          </div>

          <div class="field-group">
            <span class="field-label">Eye</span>
            <div class="oph-tabs" role="group" aria-label="Eye">
              <button type="button" class="oph-tab" data-st-eye="OD" aria-pressed="true">OD</button>
              <button type="button" class="oph-tab" data-st-eye="OS" aria-pressed="false">OS</button>
              <button type="button" class="oph-tab" data-st-eye="OU" aria-pressed="false">OU (both)</button>
            </div>
          </div>

          <div class="field-group">
            <label for="st-freq" class="field-label">Starting frequency</label>
            <select id="st-freq" class="oph-input-select">
              <option value="q1h">Every 1 h (while awake)</option>
              <option value="q2h">Every 2 h (while awake)</option>
              <option value="q4h">6× daily (q4h)</option>
              <option value="qid" selected>4× daily (q6h · QID)</option>
              <option value="tid">3× daily (q8h · TID)</option>
              <option value="bid">2× daily (q12h · BID)</option>
              <option value="qd">Once daily (QD)</option>
            </select>
          </div>

          <div class="oph-two-col">
            <div class="field-group">
              <label for="st-step-days" class="field-label">Days per step</label>
              <input id="st-step-days" type="text" inputmode="numeric" class="field-input" value="7">
            </div>
            <div class="field-group">
              <label for="st-date" class="field-label">Start date</label>
              <input id="st-date" type="date" class="oph-inline-date">
            </div>
          </div>

          <div class="presets">
            <span class="presets__label">Duration:</span>
            <button type="button" class="preset-btn" data-st-days="3">3 days</button>
            <button type="button" class="preset-btn" data-st-days="5">5 days</button>
            <button type="button" class="preset-btn" data-st-days="7">1 week</button>
            <button type="button" class="preset-btn" data-st-days="14">2 weeks</button>
          </div>

          <label class="oph-check-item">
            <input id="st-qod" type="checkbox">
            <div><strong>Add alternate-day tail step</strong><span>1 drop every other day (QOD) at end</span></div>
          </label>
          <p id="st-error" class="field-message field-message--error" role="alert" hidden></p>
        </div>
      </div>

      <div class="panel" aria-live="polite">
        <div class="oph-taper-print-header">
          <h2 id="st-print-title">Topical Steroid Taper Schedule</h2>
          <p id="st-print-meta">—</p>
        </div>

        <div class="results-stack">
          <div class="oph-metrics-grid oph-metrics-grid--3">
            <div class="oph-metric"><span class="oph-metric__label">Date span</span><span id="st-summary" class="oph-metric__val" style="font-size:0.86rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Total duration</span><span id="st-total-days" class="oph-metric__val" style="font-size:0.9rem;">—</span></div>
            <div class="oph-metric"><span class="oph-metric__label">Est. bottles</span><span id="st-bottles" class="oph-metric__val" style="font-size:0.9rem;">—</span></div>
          </div>

          <div class="oph-table-wrap">
            <table class="oph-table">
              <thead><tr><th>#</th><th>Frequency</th><th>Dates</th><th>Days</th><th style="text-align:center;">Done</th></tr></thead>
              <tbody id="st-table-body"></tbody>
            </table>
          </div>

          <div class="action-row no-print">
            <button type="button" id="st-print" class="btn btn--primary">Print schedule</button>
            <button type="button" id="copy-result" class="btn btn--secondary"><span data-copy-label>Copy text</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Practical patient handout notes</h2>
        <p>Bottle estimates assume ~95–100 drops per 5 mL bottle (doubled when treating both eyes). Remind patients to shake ophthalmic suspensions before use and return urgently for worsening pain, redness, or decreased vision.</p>
      </section>`
    }
  },

  // 9. Cuestionario de Ojo Seco (OSDI)
  {
    calcId: 'osdi-dry-eye',
    group: 'clinical',
    slugEs: 'cuestionario-ojo-seco-osdi',
    slugEn: 'osdi-dry-eye-questionnaire',
    es: {
      title: 'Cuestionario OSDI de Ojo Seco Interactivo (Puntaje Automático) | CalcFisio',
      description: 'Completá las 12 preguntas del índice OSDI (Ocular Surface Disease Index) con exclusión automática de N/A, subescalas y severidad.',
      breadcrumb: 'Ojo seco (OSDI)',
      h1: 'Cuestionario de Ojo Seco (OSDI)',
      lead: 'Evaluación interactiva de las 12 preguntas del índice de enfermedad de la superficie ocular (OSDI), excluyendo respuestas N/A del denominador en tiempo real.',
      disclaimer: 'El puntaje OSDI cuantifica síntomas subjetivos y debe complementarse con examen de la superficie ocular (BUT, tinción, osmolaridad lagrimal).',
      body: `<section class="calc-layout oph-layout-wide" aria-label="Cuestionario OSDI de ojo seco">
      <div class="panel">
        <div class="result-card__head" style="margin-bottom:0.75rem;">
          <div>
            <h2 class="panel__title">Última semana: frecuencia de síntomas</h2>
            <p class="panel__subtitle">0 Nunca · 1 A veces · 2 La mitad · 3 Casi siempre · 4 Siempre</p>
          </div>
        </div>
        <div class="presets" style="margin-bottom:1rem;">
          <span class="presets__label">Demos:</span>
          <button type="button" class="preset-btn" data-osdi-preset="normal">Normal</button>
          <button type="button" class="preset-btn" data-osdi-preset="mild">Leve</button>
          <button type="button" class="preset-btn" data-osdi-preset="moderate">Moderado</button>
          <button type="button" class="preset-btn" data-osdi-preset="severe">Severo</button>
          <button type="button" class="preset-btn" id="osdi-clear">Limpiar</button>
        </div>
        <div id="osdi-questions"></div>
      </div>

      <div class="panel" aria-live="polite" style="align-self:start; position:sticky; top:84px;">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">Puntaje OSDI</span>
              <span id="osdi-badge" class="status-badge" data-status="normal">Normal</span>
            </div>
            <div class="result-card__value-row">
              <span id="osdi-out-score" class="result-value">—</span>
              <span class="result-unit">/ 100</span>
            </div>
            <p class="result-ref">0–12 Normal · 13–22 Leve · 23–32 Moderado · 33–100 Severo</p>
          </div>

          <div class="formula-box">
            <div class="formula-box__title">Fórmula aplicada</div>
            <div id="osdi-formula" class="formula-box__calc">—</div>
          </div>

          <div class="oph-bars">
            <div class="oph-bar-row"><span class="oph-bar-row__label">A · Síntomas</span><div class="oph-bar-row__track"><div id="osdi-bar-a" class="oph-bar-row__fill" style="width:0%"></div></div><span id="osdi-val-a" class="oph-bar-row__val">—</span></div>
            <div class="oph-bar-row"><span class="oph-bar-row__label">B · Función</span><div class="oph-bar-row__track"><div id="osdi-bar-b" class="oph-bar-row__fill" style="width:0%"></div></div><span id="osdi-val-b" class="oph-bar-row__val">—</span></div>
            <div class="oph-bar-row"><span class="oph-bar-row__label">C · Ambiente</span><div class="oph-bar-row__track"><div id="osdi-bar-c" class="oph-bar-row__fill" style="width:0%"></div></div><span id="osdi-val-c" class="oph-bar-row__val">—</span></div>
          </div>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copiar puntaje</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Cálculo oficial del índice OSDI</h2>
        <p>El puntaje se calcula como <code>OSDI = (Suma × 25) / N</code>, donde <code>N</code> es únicamente el número de preguntas respondidas (0 a 4), excluyendo automáticamente las marcadas como <strong>N/A</strong> en las subescalas B y C.</p>
      </section>`
    },
    en: {
      title: 'OSDI Dry Eye Questionnaire (Interactive Score Calculator) | CalcFisio',
      description: 'Complete the 12-item Ocular Surface Disease Index (OSDI) with automatic N/A exclusion, subscale breakdown, and severity grading.',
      breadcrumb: 'OSDI dry eye',
      h1: 'OSDI Dry Eye Questionnaire',
      lead: 'Interactive 12-item Ocular Surface Disease Index with automatic exclusion of N/A responses from the denominator and real-time severity grading.',
      disclaimer: 'OSDI captures subjective symptoms only and should be interpreted alongside clinical dry eye testing (TBUT, staining, tear osmolarity).',
      body: `<section class="calc-layout oph-layout-wide" aria-label="OSDI dry eye questionnaire">
      <div class="panel">
        <div class="result-card__head" style="margin-bottom:0.75rem;">
          <div>
            <h2 class="panel__title">Past week: symptom frequency</h2>
            <p class="panel__subtitle">0 Never · 1 Some · 2 Half · 3 Most · 4 All of the time</p>
          </div>
        </div>
        <div class="presets" style="margin-bottom:1rem;">
          <span class="presets__label">Demos:</span>
          <button type="button" class="preset-btn" data-osdi-preset="normal">Normal</button>
          <button type="button" class="preset-btn" data-osdi-preset="mild">Mild</button>
          <button type="button" class="preset-btn" data-osdi-preset="moderate">Moderate</button>
          <button type="button" class="preset-btn" data-osdi-preset="severe">Severe</button>
          <button type="button" class="preset-btn" id="osdi-clear">Clear</button>
        </div>
        <div id="osdi-questions"></div>
      </div>

      <div class="panel" aria-live="polite" style="align-self:start; position:sticky; top:84px;">
        <div class="results-stack">
          <div class="result-card result-card--primary">
            <div class="result-card__head">
              <span class="result-card__label">OSDI Score</span>
              <span id="osdi-badge" class="status-badge" data-status="normal">Normal</span>
            </div>
            <div class="result-card__value-row">
              <span id="osdi-out-score" class="result-value">—</span>
              <span class="result-unit">/ 100</span>
            </div>
            <p class="result-ref">0–12 Normal · 13–22 Mild · 23–32 Moderate · 33–100 Severe</p>
          </div>

          <div class="formula-box">
            <div class="formula-box__title">Applied formula</div>
            <div id="osdi-formula" class="formula-box__calc">—</div>
          </div>

          <div class="oph-bars">
            <div class="oph-bar-row"><span class="oph-bar-row__label">A · Symptoms</span><div class="oph-bar-row__track"><div id="osdi-bar-a" class="oph-bar-row__fill" style="width:0%"></div></div><span id="osdi-val-a" class="oph-bar-row__val">—</span></div>
            <div class="oph-bar-row"><span class="oph-bar-row__label">B · Function</span><div class="oph-bar-row__track"><div id="osdi-bar-b" class="oph-bar-row__fill" style="width:0%"></div></div><span id="osdi-val-b" class="oph-bar-row__val">—</span></div>
            <div class="oph-bar-row"><span class="oph-bar-row__label">C · Triggers</span><div class="oph-bar-row__track"><div id="osdi-bar-c" class="oph-bar-row__fill" style="width:0%"></div></div><span id="osdi-val-c" class="oph-bar-row__val">—</span></div>
          </div>

          <div class="action-row">
            <button type="button" id="copy-result" class="btn btn--primary"><span data-copy-label>Copy score</span></button>
          </div>
        </div>
      </div>
    </section>`,
      didactic: `<section>
        <h2>Official OSDI scoring formula</h2>
        <p>The score equals <code>OSDI = (Sum × 25) / N</code>, where <code>N</code> counts only answered items (0–4), automatically excluding any <strong>N/A</strong> items in subscales B and C.</p>
      </section>`
    }
  }
];

async function main() {
  const esDir = path.join(PUBLIC_DIR, 'calculadoras');
  const enDir = path.join(PUBLIC_DIR, 'en', 'calculators');
  await fs.mkdir(esDir, { recursive: true });
  await fs.mkdir(enDir, { recursive: true });

  for (const cfg of PAGES) {
    const esHtml = renderPage(cfg, 'es');
    const enHtml = renderPage(cfg, 'en');
    await Promise.all([
      fs.writeFile(path.join(esDir, `${cfg.slugEs}.html`), esHtml, 'utf8'),
      fs.writeFile(path.join(enDir, `${cfg.slugEn}.html`), enHtml, 'utf8')
    ]);
  }

  console.log(`Páginas generadas (Oftalmología + HCQ): ${PAGES.length * 2} archivos (${PAGES.length} ES + ${PAGES.length} EN).`);
}

main().catch((err) => {
  console.error('Error al generar páginas de Oftalmología:', err);
  process.exit(1);
});
