#!/usr/bin/env node
/**
 * CalcFisio — Generador estático para Pediatría y Clínica Médica (ES + EN, 6 HTML)
 *
 * Genera:
 *   - Percentiles Pediátricos (OMS): ES y EN
 *   - Presión Arterial Media (PAM): ES y EN
 *   - Tasa de Filtración Glomerular (CKD-EPI 2021): ES y EN
 *
 * Uso:
 *   node scripts/build-specialty-pages.mjs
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

function buildNavItems(lang, activeSpecialty) {
  if (lang === 'en') {
    return `<li><a href="/en/">Home</a></li>
            <li><a href="/en/#ophthalmology"${activeSpecialty === 'oph' ? ' aria-current="page"' : ''}>Ophthalmology</a></li>
            <li><a href="/en/#pediatrics"${activeSpecialty === 'ped' ? ' aria-current="page"' : ''}>Pediatrics</a></li>
            <li><a href="/en/#internal-milieu"${activeSpecialty === 'med' ? ' aria-current="page"' : ''}>Internal Milieu</a></li>
            <li><a href="/en/#internal-medicine"${activeSpecialty === 'clin' ? ' aria-current="page"' : ''}>Internal Medicine</a></li>`;
  }
  return `<li><a href="/">Inicio</a></li>
            <li><a href="/#oftalmologia"${activeSpecialty === 'oph' ? ' aria-current="page"' : ''}>Oftalmología</a></li>
            <li><a href="/#pediatria"${activeSpecialty === 'ped' ? ' aria-current="page"' : ''}>Pediatría</a></li>
            <li><a href="/#medio-interno"${activeSpecialty === 'med' ? ' aria-current="page"' : ''}>Medio Interno</a></li>
            <li><a href="/#clinica"${activeSpecialty === 'clin' ? ' aria-current="page"' : ''}>Clínica Médica</a></li>`;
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

function renderShell(cfg, lang) {
  const isEn = lang === 'en';
  const loc = cfg[lang];
  const esCanonical = `${SITE_URL}/calculadoras/${cfg.slugEs}`;
  const enCanonical = `${SITE_URL}/en/calculators/${cfg.slugEn}`;
  const selfCanonical = isEn ? enCanonical : esCanonical;
  const esHref = `/calculadoras/${cfg.slugEs}.html`;
  const enHref = `/en/calculators/${cfg.slugEn}.html`;
  const homeHref = isEn ? '/en/' : '/';
  const specHref = isEn ? `/en/#${cfg.anchorEn}` : `/#${cfg.anchorEs}`;
  const specLabel = isEn ? cfg.specialtyEn : cfg.specialtyEs;

  const scriptsHtml = cfg.scripts.map((src) => `  <script src="${src}" defer></script>`).join('\n');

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
  ${schemaJson}
  </script>
</head>
<body>
  <a href="#main-content" class="skip-link">${isEn ? 'Skip to main content' : 'Saltar al contenido principal'}</a>

  <header class="site-header">
    <div class="container site-header__inner">
      <a href="${homeHref}" class="brand" aria-label="CalcFisio">
        <img src="/assets/favicon.svg" alt="" class="brand__mark" width="30" height="30">
        <span>CalcFisio</span>
      </a>

      <div class="nav-wrap">
        <nav aria-label="${isEn ? 'Medical specialties' : 'Especialidades médicas'}">
          <ul class="nav-links">
            ${buildNavItems(lang, cfg.activeKey)}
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

  <main id="main-content" class="container">
    <nav class="breadcrumb" aria-label="${isEn ? 'Breadcrumb' : 'Ruta de navegación'}">
      <a href="${homeHref}">${isEn ? 'Home' : 'Inicio'}</a>
      <span class="breadcrumb__sep" aria-hidden="true">›</span>
      <a href="${specHref}">${escapeHtml(specLabel)}</a>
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
      <a href="${specHref}" class="btn btn--secondary">${isEn ? `← Back to ${escapeHtml(specLabel)}` : `← Volver a ${escapeHtml(specLabel)}`}</a>
    </div>
  </main>

  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div>
        <div class="site-footer__brand">CalcFisio</div>
        <p class="site-footer__note">
          ${isEn
            ? 'Educational calculators for physiology, pediatrics, ophthalmology, and internal medicine. They do not replace clinical judgment.'
            : 'Calculadoras educativas de fisiología, pediatría, oftalmología y clínica médica. No reemplazan el criterio profesional.'}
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
${scriptsHtml}
</body>
</html>
`;
}

function pediatricBody(isEn) {
  return `
    <section class="ped-layout" aria-label="${isEn ? 'WHO pediatric growth percentiles calculator' : 'Calculadora de percentiles pediátricos OMS'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Patient measurements' : 'Datos del paciente'}</h2>
        <p class="panel__subtitle">${isEn ? 'Enter sex, age (or dates), and anthropometric measurements.' : 'Seleccioná sexo, edad (o fechas) y mediciones antropométricas.'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Clinical presets' : 'Ejemplos clínicos'}">
          <span class="preset-bar__label">${isEn ? 'Presets' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-ped-preset data-sex="boys" data-age-months="0" data-weight="3.35" data-height="49.9" data-hc="34.5">${isEn ? 'Newborn' : 'RN 0m'}</button>
          <button type="button" class="preset-btn" data-ped-preset data-sex="girls" data-age-months="6" data-weight="7.3" data-height="65.7" data-hc="42.2">${isEn ? '6 mo girl' : '6m niña'}</button>
          <button type="button" class="preset-btn" data-ped-preset data-sex="boys" data-age-months="12" data-weight="9.65" data-height="75.7" data-hc="46.1">${isEn ? '12 mo boy' : '12m niño'}</button>
          <button type="button" class="preset-btn" data-ped-preset data-sex="girls" data-age-months="48" data-weight="16.1" data-height="102.7" data-hc="49.5">${isEn ? '4 y girl' : '4a niña'}</button>
          <button type="button" class="preset-btn" data-ped-preset data-sex="boys" data-age-months="120" data-weight="31.2" data-height="137.8" data-hc="">${isEn ? '10 y boy' : '10a niño'}</button>
          <button type="button" class="preset-btn" data-ped-preset data-sex="girls" data-age-months="180" data-weight="52.1" data-height="159.8" data-hc="">${isEn ? '15 y girl' : '15a niña'}</button>
        </div>

        <form id="ped-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="field-group">
            <span class="field-label">${isEn ? 'Biological sex' : 'Sexo'}</span>
            <div class="segmented-control ped-sex-toggle" role="group" aria-label="${isEn ? 'Sex' : 'Sexo'}">
              <button type="button" class="segmented-control__btn" data-ped-sex="boys" aria-pressed="true">${isEn ? 'Boy' : 'Niño'}</button>
              <button type="button" class="segmented-control__btn" data-ped-sex="girls" aria-pressed="false">${isEn ? 'Girl' : 'Niña'}</button>
            </div>
          </div>

          <div class="field-group">
            <div class="field-header">
              <span class="field-label">${isEn ? 'Age' : 'Edad (0–19 años)'}</span>
              <div class="segmented-control ped-age-mode" role="group" aria-label="${isEn ? 'Age input mode' : 'Modo de ingreso de edad'}">
                <button type="button" class="segmented-control__btn" data-ped-age-mode="ym" aria-pressed="true">${isEn ? 'Years / mo' : 'Años / m'}</button>
                <button type="button" class="segmented-control__btn" data-ped-age-mode="dates" aria-pressed="false">${isEn ? 'Dates' : 'Fechas'}</button>
              </div>
            </div>

            <div id="ped-age-ym" class="oph-two-col">
              <div>
                <label for="ped-years" class="sr-only">${isEn ? 'Years' : 'Años'}</label>
                <div class="ped-stepper ped-stepper--compact">
                  <button type="button" class="ped-stepper__btn" data-ped-step="years" data-dir="-1" aria-label="${isEn ? 'Decrease years' : 'Restar un año'}">−</button>
                  <input id="ped-years" type="text" inputmode="decimal" class="field-input" value="1" placeholder="${isEn ? 'Years' : 'Años'}">
                  <button type="button" class="ped-stepper__btn" data-ped-step="years" data-dir="1" aria-label="${isEn ? 'Increase years' : 'Sumar un año'}">+</button>
                </div>
                <p class="field-hint">${isEn ? 'Years (0–19)' : 'Años (0–19)'}</p>
              </div>
              <div>
                <label for="ped-months" class="sr-only">${isEn ? 'Months' : 'Meses'}</label>
                <div class="ped-stepper ped-stepper--compact">
                  <button type="button" class="ped-stepper__btn" data-ped-step="months" data-dir="-1" aria-label="${isEn ? 'Decrease months' : 'Restar un mes'}">−</button>
                  <input id="ped-months" type="text" inputmode="decimal" class="field-input" value="0" placeholder="${isEn ? 'Months' : 'Meses'}">
                  <button type="button" class="ped-stepper__btn" data-ped-step="months" data-dir="1" aria-label="${isEn ? 'Increase months' : 'Sumar un mes'}">+</button>
                </div>
                <p class="field-hint">${isEn ? 'Months (0–11.9)' : 'Meses (0–11,9)'}</p>
              </div>
            </div>

            <div id="ped-age-dates" class="ped-dates-stack" hidden>
              <div>
                <label for="ped-dob" class="field-hint">${isEn ? 'Birth date' : 'Nacimiento'}</label>
                <input id="ped-dob" type="date" class="field-input">
              </div>
              <div>
                <label for="ped-meas-date" class="field-hint">${isEn ? 'Measurement date' : 'Fecha control'}</label>
                <input id="ped-meas-date" type="date" class="field-input">
              </div>
            </div>

            <p id="ped-age-summary" class="ped-age-summary"></p>
            <p id="ped-error" class="field-message" role="alert" hidden></p>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="ped-weight" class="field-label">${isEn ? 'Weight' : 'Peso'}</label>
              <span class="field-ref">${isEn ? '0–10 y WFA · 0–19 y BMI' : '0–10a P/E · 0–19a IMC'}</span>
            </div>
            <div class="ped-stepper">
              <button type="button" class="ped-stepper__btn" data-ped-step="weight" data-dir="-1" aria-label="${isEn ? 'Decrease weight' : 'Bajar peso'}">−</button>
              <input id="ped-weight" type="text" inputmode="decimal" class="field-input" value="9.65" placeholder="${isEn ? 'e.g. 9.65' : 'Ej: 9.65'}">
              <button type="button" class="ped-stepper__btn" data-ped-step="weight" data-dir="1" aria-label="${isEn ? 'Increase weight' : 'Subir peso'}">+</button>
              <label for="ped-weight-unit" class="sr-only">${isEn ? 'Weight unit' : 'Unidad de peso'}</label>
              <select id="ped-weight-unit" class="field-unit-select">
                <option value="kg" selected>kg</option>
                <option value="lb">lb</option>
              </select>
            </div>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="ped-height" class="field-label">${isEn ? 'Length / Height' : 'Longitud / Talla'}</label>
              <span class="field-ref">${isEn ? '<24m supine · ≥24m standing' : '<24m acostado · ≥24m de pie'}</span>
            </div>
            <div class="ped-stepper">
              <button type="button" class="ped-stepper__btn" data-ped-step="height" data-dir="-1" aria-label="${isEn ? 'Decrease length or height' : 'Bajar talla'}">−</button>
              <input id="ped-height" type="text" inputmode="decimal" class="field-input" value="75.7" placeholder="${isEn ? 'e.g. 75.7' : 'Ej: 75.7'}">
              <button type="button" class="ped-stepper__btn" data-ped-step="height" data-dir="1" aria-label="${isEn ? 'Increase length or height' : 'Subir talla'}">+</button>
              <label for="ped-height-unit" class="sr-only">${isEn ? 'Length unit' : 'Unidad de talla'}</label>
              <select id="ped-height-unit" class="field-unit-select">
                <option value="cm" selected>cm</option>
                <option value="in">in</option>
              </select>
            </div>
            <div class="field-header" style="margin-top:0.35rem;">
              <label for="ped-posture" class="field-hint">${isEn ? 'Measured posture' : 'Postura de medición'}</label>
              <select id="ped-posture" class="ped-select-compact">
                <option value="auto" selected>${isEn ? 'Auto (WHO standard)' : 'Automático (OMS)'}</option>
                <option value="recumbent">${isEn ? 'Recumbent length' : 'Acostado (longitud)'}</option>
                <option value="standing">${isEn ? 'Standing height' : 'De pie (talla)'}</option>
              </select>
            </div>
            <p id="ped-posture-note" class="ped-note" hidden></p>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="ped-hc" class="field-label">${isEn ? 'Head circumference' : 'Perímetro cefálico'}</label>
              <span class="field-ref">${isEn ? 'Optional (0–5 y)' : 'Opcional (0–5 años)'}</span>
            </div>
            <div class="ped-stepper">
              <button type="button" class="ped-stepper__btn" data-ped-step="hc" data-dir="-1" aria-label="${isEn ? 'Decrease head circumference' : 'Bajar perímetro cefálico'}">−</button>
              <input id="ped-hc" type="text" inputmode="decimal" class="field-input" value="46.1" placeholder="${isEn ? 'e.g. 46.1' : 'Ej: 46.1'}">
              <button type="button" class="ped-stepper__btn" data-ped-step="hc" data-dir="1" aria-label="${isEn ? 'Increase head circumference' : 'Subir perímetro cefálico'}">+</button>
              <label for="ped-hc-unit" class="sr-only">${isEn ? 'Head circumference unit' : 'Unidad de perímetro cefálico'}</label>
              <select id="ped-hc-unit" class="field-unit-select">
                <option value="cm" selected>cm</option>
                <option value="in">in</option>
              </select>
            </div>
          </div>
        </form>
      </div>

      <div class="ped-results-stack">
        <div id="ped-cards-mount" class="ped-indicators-grid" aria-live="polite"></div>

        <div class="ped-chart-box">
          <div class="ped-chart-toolbar">
            <div class="ped-chart-tabs" role="group" aria-label="${isEn ? 'Growth chart indicator' : 'Indicador de la curva'}">
              <button type="button" class="oph-tab" data-ped-chart="wfa" aria-pressed="true">${isEn ? 'Weight/Age' : 'Peso/Edad'}</button>
              <button type="button" class="oph-tab" data-ped-chart="lhfa" aria-pressed="false">${isEn ? 'Height/Age' : 'Talla/Edad'}</button>
              <button type="button" class="oph-tab" data-ped-chart="bfa" aria-pressed="false">${isEn ? 'BMI/Age' : 'IMC/Edad'}</button>
              <button type="button" class="oph-tab" data-ped-chart="hcfa" aria-pressed="false">${isEn ? 'Head Circ.' : 'P. Cefálico'}</button>
              <button type="button" class="oph-tab" data-ped-chart="wflh" aria-pressed="false">${isEn ? 'Weight/Length' : 'Peso/Talla'}</button>
            </div>

            <div class="ped-chart-controls">
              <div class="segmented-control" role="group" aria-label="${isEn ? 'Curve scale' : 'Escala de curvas'}">
                <button type="button" class="segmented-control__btn" data-ped-curve="percentiles" aria-pressed="true">${isEn ? 'Percentiles' : 'Percentiles'}</button>
                <button type="button" class="segmented-control__btn" data-ped-curve="zscore" aria-pressed="false">${isEn ? 'Z-scores' : 'Puntaje Z'}</button>
              </div>
              <label for="ped-zoom" class="sr-only">${isEn ? 'Age window' : 'Rango del eje X'}</label>
              <select id="ped-zoom" class="ped-select-compact">
                <option value="auto" selected>${isEn ? 'Auto range' : 'Rango auto'}</option>
                <option value="0-24">0–24 m</option>
                <option value="0-60">0–5 ${isEn ? 'y' : 'a'}</option>
                <option value="60-228">5–19 ${isEn ? 'y' : 'a'}</option>
                <option value="full">${isEn ? 'Full range' : 'Todo el rango'}</option>
              </select>
            </div>
          </div>

          <div id="ped-chart-mount"></div>

          <div class="ped-actions-row">
            <button type="button" id="ped-copy-summary" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy summary' : 'Copiar resumen'}</button>
            <button type="button" id="ped-download-svg" class="btn btn--secondary">${isEn ? 'Download chart (SVG)' : 'Descargar curva (SVG)'}</button>
          </div>
        </div>
      </div>
    </section>
  `;
}

function mapBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Mean arterial pressure calculator' : 'Calculadora de presión arterial media'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Blood pressure readings' : 'Valores de presión arterial'}</h2>
        <p class="panel__subtitle">${isEn ? 'Enter systolic and diastolic pressure in mmHg. Heart rate is optional.' : 'Ingresá PAS y PAD en mmHg. La frecuencia cardíaca es opcional.'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Quick examples' : 'Casos rápidos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-map-preset data-sbp="120" data-dbp="80" data-hr="72">${isEn ? 'Normal 120/80' : 'Normal 120/80'}</button>
          <button type="button" class="preset-btn" data-map-preset data-sbp="85" data-dbp="50" data-hr="112">${isEn ? 'Shock 85/50' : 'Hipotensión 85/50'}</button>
          <button type="button" class="preset-btn" data-map-preset data-sbp="155" data-dbp="95" data-hr="80">${isEn ? 'HTN 155/95' : 'HTA 155/95'}</button>
          <button type="button" class="preset-btn" data-map-preset data-sbp="160" data-dbp="65" data-hr="68">${isEn ? 'Wide PP' : 'PP amplia'}</button>
        </div>

        <form id="map-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="map-sbp" class="field-label">${isEn ? 'Systolic BP (SBP)' : 'Sistólica (PAS)'}</label>
              <input id="map-sbp" type="text" inputmode="decimal" class="field-input" value="120">
              <p class="field-hint">mmHg</p>
            </div>
            <div class="field-group">
              <label for="map-dbp" class="field-label">${isEn ? 'Diastolic BP (DBP)' : 'Diastólica (PAD)'}</label>
              <input id="map-dbp" type="text" inputmode="decimal" class="field-input" value="80">
              <p class="field-hint">mmHg</p>
            </div>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="map-hr" class="field-label">${isEn ? 'Heart rate (optional)' : 'Frecuencia cardíaca (opcional)'}</label>
              <span class="field-ref">30–220 ${isEn ? 'bpm' : 'lpm'}</span>
            </div>
            <input id="map-hr" type="text" inputmode="decimal" class="field-input" value="72" placeholder="${isEn ? 'e.g. 72' : 'Ej: 72'}">
            <p class="field-hint">${isEn ? 'Enables Razminia HR-adjusted MAP estimate.' : 'Calcula además la PAM ajustada por FC (Razminia).'}</p>
          </div>
          <p id="map-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Mean Arterial Pressure (MAP)' : 'Presión Arterial Media (PAM)'}</div>
          <div class="result-value-row">
            <span id="map-value" class="result-value">${isEn ? '93.3' : '93,3'}</span>
            <span class="result-unit">mmHg</span>
          </div>
          <div class="result-ref">${isEn ? 'Typical physiological range: 70–100 mmHg' : 'Rango fisiológico habitual: 70–100 mmHg'}</div>
          <span id="map-badge" class="status-badge status-badge--ok"></span>
          <p id="map-desc" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <div class="oph-metrics-grid" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Pulse pressure (PP)' : 'Presión de pulso (PP)'}</span>
            <span id="map-pp" class="oph-metric__val">40 mmHg</span>
            <span class="oph-metric__hint">${isEn ? 'SBP − DBP' : 'PAS − PAD'}</span>
          </div>
          <div id="map-hr-adj-wrap" class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'HR-adjusted MAP' : 'PAM ajustada por FC'}</span>
            <span id="map-hr-adj" class="oph-metric__val">${isEn ? '96.7 mmHg' : '96,7 mmHg'}</span>
            <span class="oph-metric__hint">Razminia (2004)</span>
          </div>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Substitution' : 'Fórmula aplicada'}</div>
          <code id="map-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="map-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function egfrBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'CKD-EPI 2021 eGFR calculator' : 'Calculadora TFG CKD-EPI 2021'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Adult lab parameters' : 'Parámetros del paciente adulto'}</h2>
        <p class="panel__subtitle">${isEn ? 'Race-free CKD-EPI 2021 creatinine equation (≥ 18 years).' : 'Ecuación CKD-EPI 2021 con creatinina sérica sin factor racial (≥ 18 años).'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Clinical examples' : 'Casos rápidos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-egfr-preset data-age="40" data-sex="male" data-cr="0.9">${isEn ? 'Healthy 40y M' : 'Sano 40a M'}</button>
          <button type="button" class="preset-btn" data-egfr-preset data-age="72" data-sex="female" data-cr="1.2">${isEn ? '72y F · 1.2' : '72a F · 1,2'}</button>
          <button type="button" class="preset-btn" data-egfr-preset data-age="68" data-sex="male" data-cr="2.1">${isEn ? 'CKD 68y M' : 'ERC 68a M'}</button>
          <button type="button" class="preset-btn" data-egfr-preset data-age="60" data-sex="female" data-cr="4.0">${isEn ? 'Advanced 60y F' : 'Avanzada 60a F'}</button>
        </div>

        <form id="egfr-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="field-group">
            <span class="field-label">${isEn ? 'Biological sex' : 'Sexo'}</span>
            <div class="segmented-control ped-sex-toggle" role="group" aria-label="${isEn ? 'Sex' : 'Sexo'}">
              <button type="button" class="segmented-control__btn" data-egfr-sex="male" aria-pressed="true">${isEn ? 'Male' : 'Masculino'}</button>
              <button type="button" class="segmented-control__btn" data-egfr-sex="female" aria-pressed="false">${isEn ? 'Female' : 'Femenino'}</button>
            </div>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="egfr-age" class="field-label">${isEn ? 'Age' : 'Edad'}</label>
              <span class="field-ref">18–115 ${isEn ? 'years' : 'años'}</span>
            </div>
            <input id="egfr-age" type="text" inputmode="decimal" class="field-input" value="50">
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="egfr-cr" class="field-label">${isEn ? 'Serum creatinine' : 'Creatinina sérica'}</label>
              <span class="field-ref">${isEn ? 'Steady state' : 'En estado estable'}</span>
            </div>
            <div class="input-unit-row">
              <input id="egfr-cr" type="text" inputmode="decimal" class="field-input" value="1.0">
              <label for="egfr-unit" class="sr-only">${isEn ? 'Creatinine unit' : 'Unidad de creatinina'}</label>
              <select id="egfr-unit" class="field-unit-select">
                <option value="mg_dl" selected>mg/dL</option>
                <option value="umol_l">µmol/L</option>
              </select>
            </div>
            <p class="field-hint">${isEn ? 'Equivalent:' : 'Equivalente:'} <span id="egfr-cr-conv" class="mono">—</span></p>
          </div>

          <p id="egfr-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Estimated GFR (CKD-EPI 2021)' : 'TFG estimada (CKD-EPI 2021)'}</div>
          <div class="result-value-row">
            <span id="egfr-value" class="result-value">${isEn ? '91.7' : '91,7'}</span>
            <span class="result-unit">${isEn ? 'mL/min/1.73 m²' : 'mL/min/1,73 m²'}</span>
          </div>
          <div class="result-ref">${isEn ? 'KDIGO category:' : 'Categoría KDIGO:'} <strong id="egfr-stage">G1 (≥ 90)</strong></div>
          <span id="egfr-badge" class="status-badge status-badge--ok"></span>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'CKD-EPI 2021 equation' : 'Sustitución CKD-EPI 2021'}</div>
          <code id="egfr-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="egfr-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

const PAGES = [
  {
    activeKey: 'ped',
    anchorEs: 'pediatria',
    anchorEn: 'pediatrics',
    specialtyEs: 'Pediatría',
    specialtyEn: 'Pediatrics',
    slugEs: 'percentiles-pediatricos-oms',
    slugEn: 'who-pediatric-growth-percentiles',
    scripts: ['/assets/js/who-lms-data.js', '/assets/js/pediatria-percentiles.js'],
    es: {
      title: 'Percentiles Pediátricos OMS (0–19 años) — Peso, Talla, IMC y PC | CalcFisio',
      description: 'Calculadora gratuita de percentiles y puntajes Z pediátricos según tablas oficiales OMS (2006 y 2007): peso/edad, longitud-talla/edad, IMC/edad, perímetro cefálico y peso/talla con curva SVG interactiva.',
      breadcrumb: 'Percentiles Pediátricos OMS',
      h1: 'Percentiles Pediátricos (OMS)',
      lead: 'Evaluá peso, longitud/talla, IMC, perímetro cefálico y peso/talla con las tablas oficiales LMS de la OMS (0–5 años 2006 y 5–19 años 2007), puntajes Z y gráfico SVG interactivo.',
      body: pediatricBody(false),
      didactic: `
        <h2>Cómo interpretar los percentiles y puntajes Z (OMS)</h2>
        <p>Las curvas oficiales de la Organización Mundial de la Salud emplean el método estadístico <strong>Box-Cox LMS</strong> (potencia <em>L</em>, mediana <em>M</em> y coeficiente de variación <em>S</em>). Un percentil indica qué proporción de niños sanos del mismo sexo y edad queda por debajo de la medición; el <strong>puntaje Z</strong> expresa cuántas desviaciones estándar (DE) se aleja el valor respecto de la mediana (<code>P50 = 0 DE</code>).</p>
        <h3>Puntos clave según edad</h3>
        <ul>
          <li><strong>Longitud vs. talla (corte de 24 meses):</strong> por debajo de los 2 años se mide en decúbito supino (longitud); desde los 2 años se mide de pie (talla). La OMS contempla una diferencia fisiológica de aproximadamente <strong>0,7 cm</strong> entre ambas posturas.</li>
          <li><strong>Peso para la edad (0–10 años):</strong> la OMS interrumpe este indicador a los 10 años debido a la variabilidad puberal en el crecimiento estatural; entre 10 y 19 años debe evaluarse el <strong>IMC para la edad</strong>.</li>
          <li><strong>Perímetro cefálico (0–5 años):</strong> estándar oficial OMS de nacimiento a 60 meses para detectar microcefalia (&lt; −2 DE) o macrocefalia (&gt; +2 DE).</li>
          <li><strong>Extremos (|Z| &gt; 3 DE):</strong> para peso e IMC se aplica la cola restringida lineal oficial de la OMS (<code>anthro</code> / <code>anthroplus</code>) para evitar distorsiones por asimetría.</li>
        </ul>
      `,
      disclaimer: 'Herramienta educativa basada en los estándares OMS 2006/2007 (niños nacidos a término). Un solo punto aislado nunca reemplaza el seguimiento longitudinal de la curva ni el examen pediátrico (ni tablas específicas para prematuros o síndromes).'
    },
    en: {
      title: 'WHO Pediatric Growth Percentiles (0–19 y) — Weight, Height, BMI & HC | CalcFisio',
      description: 'Free WHO 2006/2007 pediatric growth percentile and Z-score calculator using official LMS tables: weight-for-age, length/height-for-age, BMI-for-age, head circumference, and weight-for-length/height with interactive SVG charts.',
      breadcrumb: 'WHO Growth Percentiles',
      h1: 'WHO Pediatric Growth Percentiles',
      lead: 'Compute exact percentiles, Z-scores, and interactive SVG growth charts using official WHO 2006 (0–5 y) and WHO 2007 (5–19 y) LMS reference tables.',
      body: pediatricBody(true),
      didactic: `
        <h2>How to interpret WHO percentiles and Z-scores</h2>
        <p>Official WHO growth standards use the <strong>Box-Cox LMS method</strong> (power <em>L</em>, median <em>M</em>, and coefficient of variation <em>S</em>). Percentiles rank a child relative to healthy peers of the same sex and age, while <strong>Z-scores</strong> quantify distance in standard deviations (SD) from the median (<code>P50 = 0 SD</code>).</p>
        <h3>Key clinical rules by age</h3>
        <ul>
          <li><strong>Length vs. standing height (24-month switch):</strong> children under 24 months are measured supine (length), and children ≥ 24 months standing (height). WHO applies a <strong>0.7 cm</strong> posture adjustment when the opposite method is recorded.</li>
          <li><strong>Weight-for-age (0–10 years):</strong> WHO stops WFA at 10 years because pubertal timing widens weight-by-age spread; use <strong>BMI-for-age</strong> for ages 10–19 years.</li>
          <li><strong>Head circumference (0–5 years):</strong> WHO 2006 covers birth to 60 months (&lt; −2 SD microcephaly; &gt; +2 SD macrocephaly).</li>
          <li><strong>Extreme tails (|Z| &gt; 3 SD):</strong> restricted linear SD23 extrapolation matches the official WHO <code>anthro</code> and <code>anthroplus</code> packages.</li>
        </ul>
      `,
      disclaimer: 'Educational tool using official WHO 2006/2007 LMS standards for term infants and children. Always interpret growth trends longitudinally with a pediatrician; use dedicated charts for preterm infants or specific syndromes.'
    }
  },
  {
    activeKey: 'clin',
    anchorEs: 'clinica',
    anchorEn: 'internal-medicine',
    specialtyEs: 'Clínica Médica',
    specialtyEn: 'Internal Medicine',
    slugEs: 'presion-arterial-media',
    slugEn: 'mean-arterial-pressure',
    scripts: ['/assets/js/clinica-medica.js'],
    es: {
      title: 'Calculadora de Presión Arterial Media (PAM) y Presión de Pulso | CalcFisio',
      description: 'Calculá la presión arterial media (PAM), la presión de pulso y la variante ajustada por frecuencia cardíaca (Razminia) a partir de PAS y PAD.',
      breadcrumb: 'Presión Arterial Media (PAM)',
      h1: 'Presión Arterial Media (PAM)',
      lead: 'Determiná la presión media de perfusión tisular, la presión de pulso y la estimación ajustada por frecuencia cardíaca en tiempo real.',
      body: mapBody(false),
      didactic: `
        <h2>Fórmula clásica y fundamento fisiológico</h2>
        <p>En reposo, el ciclo cardíaco transcurre aproximadamente dos tercios en diástole y un tercio en sístole. Por ello, la presión arterial media se aproxima como:</p>
        <p><code>PAM = (PAS + 2 × PAD) / 3 = PAD + PP / 3</code></p>
        <p>A frecuencias cardíacas elevadas la diástole se acorta, motivo por el cual la ecuación de <strong>Razminia (2004)</strong> ajusta la ponderación sistólica: <code>PAM = PAD + (0,33 + 0,0012 × FC) × PP</code>.</p>
      `,
      disclaimer: 'Herramienta educativa. Los objetivos de PAM (por ejemplo ≥ 65 mmHg en choque séptico) deben individualizarse según edad, hipertensión crónica y criterio médico.'
    },
    en: {
      title: 'Mean Arterial Pressure (MAP) & Pulse Pressure Calculator | CalcFisio',
      description: 'Calculate mean arterial pressure (MAP), pulse pressure, and heart-rate adjusted MAP (Razminia) from systolic and diastolic blood pressure.',
      breadcrumb: 'Mean Arterial Pressure (MAP)',
      h1: 'Mean Arterial Pressure (MAP)',
      lead: 'Compute systemic organ perfusion pressure, pulse pressure, and optional heart-rate-adjusted MAP instantly.',
      body: mapBody(true),
      didactic: `
        <h2>Standard formula and physiology</h2>
        <p>At resting heart rates, diastole occupies roughly two-thirds of the cardiac cycle, giving the classic approximation:</p>
        <p><code>MAP = (SBP + 2 × DBP) / 3 = DBP + PP / 3</code></p>
        <p>At higher heart rates diastole shortens, so the optional <strong>Razminia (2004)</strong> adjustment weights pulse pressure dynamically: <code>MAP = DBP + (0.33 + 0.0012 × HR) × PP</code>.</p>
      `,
      disclaimer: 'Educational tool. Individual perfusion targets (e.g., ≥ 65 mmHg in septic shock) depend on baseline blood pressure and clinical evaluation.'
    }
  },
  {
    activeKey: 'clin',
    anchorEs: 'clinica',
    anchorEn: 'internal-medicine',
    specialtyEs: 'Clínica Médica',
    specialtyEn: 'Internal Medicine',
    slugEs: 'filtrado-glomerular-ckd-epi',
    slugEn: 'egfr-ckd-epi',
    scripts: ['/assets/js/clinica-medica.js'],
    es: {
      title: 'Calculadora TFG CKD-EPI 2021 (Sin factor racial) y Estadios KDIGO | CalcFisio',
      description: 'Estimá la tasa de filtración glomerular (TFG / eGFR) con la ecuación CKD-EPI 2021 basada en creatinina sérica (mg/dL o µmol/L) sin factor racial y clasificación KDIGO G1–G5.',
      breadcrumb: 'TFG (CKD-EPI 2021)',
      h1: 'Tasa de Filtración Glomerular (CKD-EPI 2021)',
      lead: 'Estimación de la función renal en adultos mediante la ecuación CKD-EPI 2021 sin ajuste racial y clasificación automática KDIGO G1–G5.',
      body: egfrBody(false),
      didactic: `
        <h2>Ecuación CKD-EPI 2021 (creatinina, sin raza)</h2>
        <p><code>TFG = 142 × min(Cr/κ, 1)^α × max(Cr/κ, 1)^(−1,200) × 0,9938^edad × (1,012 si mujer)</code></p>
        <p>Donde <strong>κ = 0,7</strong> y <strong>α = −0,241</strong> en mujeres; <strong>κ = 0,9</strong> y <strong>α = −0,302</strong> en varones (creatinina sérica en mg/dL).</p>
        <h3>Limitaciones prácticas</h3>
        <p>Solo es válida en <strong>adultos (≥ 18 años)</strong> con función renal en estado estable. En extremos de masa muscular, embarazo, amputaciones o injuria renal aguda conviene complementar con cistatina C o depuración medida.</p>
      `,
      disclaimer: 'Herramienta educativa. La estadificación definitiva de enfermedad renal crónica requiere cronicidad (> 3 meses) y evaluación conjunta de albuminuria (ACR) por un profesional.'
    },
    en: {
      title: 'CKD-EPI 2021 eGFR Calculator (Race-Free) & KDIGO Staging | CalcFisio',
      description: 'Estimate glomerular filtration rate (eGFR) with the race-free CKD-EPI 2021 serum creatinine equation (mg/dL or µmol/L) and KDIGO G1–G5 categories.',
      breadcrumb: 'eGFR (CKD-EPI 2021)',
      h1: 'Estimated GFR (CKD-EPI 2021)',
      lead: 'Race-free adult kidney function estimation from serum creatinine with instant KDIGO G1–G5 staging and unit conversion.',
      body: egfrBody(true),
      didactic: `
        <h2>CKD-EPI 2021 creatinine equation (race-free)</h2>
        <p><code>eGFR = 142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^(−1.200) × 0.9938^age × (1.012 if female)</code></p>
        <p>With <strong>κ = 0.7</strong>, <strong>α = −0.241</strong> for females; <strong>κ = 0.9</strong>, <strong>α = −0.302</strong> for males (Scr in mg/dL).</p>
        <h3>Clinical caveats</h3>
        <p>Validated for <strong>adults (≥ 18 years)</strong> in steady state. In acute kidney injury, pregnancy, amputations, or extremes of muscle mass, consider cystatin C or measured clearance.</p>
      `,
      disclaimer: 'Educational tool. Chronic kidney disease classification requires persistence (> 3 months) and albuminuria (ACR) assessment alongside clinical review.'
    }
  }
];

async function main() {
  for (const cfg of PAGES) {
    const esPath = path.join(PUBLIC_DIR, 'calculadoras', `${cfg.slugEs}.html`);
    const enPath = path.join(PUBLIC_DIR, 'en', 'calculators', `${cfg.slugEn}.html`);
    await fs.mkdir(path.dirname(esPath), { recursive: true });
    await fs.mkdir(path.dirname(enPath), { recursive: true });
    await fs.writeFile(esPath, renderShell(cfg, 'es'), 'utf8');
    await fs.writeFile(enPath, renderShell(cfg, 'en'), 'utf8');
    console.log(`✓ ${cfg.slugEs}.html ↔ ${cfg.slugEn}.html`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
