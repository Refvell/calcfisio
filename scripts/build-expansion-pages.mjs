#!/usr/bin/env node
/**
 * CalcFisio — Generador estático de expansión (8 calculadoras × 2 idiomas = 16 HTML)
 *
 * Pediatría:
 *   - Dosis Pediátrica por Peso (mg/kg → mL/toma)
 * Medio Interno:
 *   - Anion Gap (Brecha Aniónica) + Figge + Delta-Delta
 *   - Sodio Corregido por Glucemia (Katz y Hillier)
 *   - Déficit de Agua Libre
 * Clínica Médica (Nefrología & Cardiología):
 *   - Clearance de Creatinina (Cockcroft-Gault)
 *   - FENa y FEUrea
 *   - Intervalo QT Corregido (QTc)
 *   - Gasto Cardíaco, Índice Cardíaco y RVS
 *
 * Uso:
 *   node scripts/build-expansion-pages.mjs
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
    about: { '@type': 'MedicalSpecialty', name: specLabel },
    audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
    isPartOf: { '@type': 'WebSite', name: 'CalcFisio', url: isEn ? `${SITE_URL}/en/` : `${SITE_URL}/` }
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
            ? 'Educational calculators for ophthalmology, pediatrics, internal milieu, and internal medicine. They do not replace clinical judgment.'
            : 'Calculadoras educativas de oftalmología, pediatría, medio interno y clínica médica. No reemplazan el criterio profesional.'}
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

// ---------- HTML bodies ----------

function pdoseBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Pediatric weight-based dosing calculator' : 'Calculadora de dosis pediátrica por peso'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Quick dosing setup' : 'Cálculo rápido'}</h2>
        <p class="panel__subtitle">${isEn ? 'Choose a medication and enter just weight, age, or height.' : 'Elegí el medicamento e ingresá solo el peso, la edad o la talla.'}</p>

        <form id="pdose-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="field-group">
            <label for="pdose-drug" class="field-label"><span class="pdose-step-tag" aria-hidden="true">1</span>${isEn ? 'Medication &amp; bottle strength' : 'Medicamento y presentación'}</label>
            <select id="pdose-drug" class="field-input">
              <option value="amox_alta" selected>${isEn ? 'Amoxicillin (high-dose — AOM / CAP)' : 'Amoxicilina (dosis alta — OMA / neumonía)'}</option>
              <option value="amox_std">${isEn ? 'Amoxicillin (standard)' : 'Amoxicilina (dosis estándar)'}</option>
              <option value="amox_clav">${isEn ? 'Amoxicillin / Clavulanate (amox. base)' : 'Amoxicilina / Clavulánico (base amox.)'}</option>
              <option value="paracetamol">${isEn ? 'Acetaminophen / Paracetamol' : 'Paracetamol (antitérmico / analgésico)'}</option>
              <option value="ibuprofeno">${isEn ? 'Ibuprofen (≥ 6 months)' : 'Ibuprofeno (≥ 6 meses)'}</option>
              <option value="azitromicina">${isEn ? 'Azithromycin' : 'Azitromicina'}</option>
              <option value="cefalexina">${isEn ? 'Cephalexin' : 'Cefalexina'}</option>
              <option value="prednisona">${isEn ? 'Prednisone oral liquid' : 'Prednisona / Meprednisona VO'}</option>
              <option value="custom">${isEn ? 'Custom medication' : 'Personalizado (ajustar mg/kg)'}</option>
            </select>
            <div id="pdose-presentations" class="pdose-pres-bar" role="group" aria-label="${isEn ? 'Presentation strengths' : 'Concentraciones habituales'}"></div>
            <p id="pdose-drug-note" class="field-hint"></p>
          </div>

          <div class="field-group">
            <div class="field-header">
              <span class="field-label"><span class="pdose-step-tag" aria-hidden="true">2</span>${isEn ? 'Child measurement (choose one)' : 'Dato del paciente (elegí uno)'}</span>
            </div>
            <div class="segmented-control" role="group" aria-label="${isEn ? 'Patient metric' : 'Dato del paciente'}">
              <button type="button" class="segmented-control__btn" data-pdose-child-mode="weight" aria-pressed="true">${isEn ? 'Weight (kg)' : 'Peso (kg)'}</button>
              <button type="button" class="segmented-control__btn" data-pdose-child-mode="age" aria-pressed="false">${isEn ? 'Age' : 'Edad'}</button>
              <button type="button" class="segmented-control__btn" data-pdose-child-mode="height" aria-pressed="false">${isEn ? 'Height (cm)' : 'Talla (cm)'}</button>
            </div>

            <div id="pdose-input-weight" style="margin-top:0.65rem;">
              <label for="pdose-weight" class="sr-only">${isEn ? 'Child weight' : 'Peso del paciente'}</label>
              <div class="ped-stepper">
                <button type="button" class="ped-stepper__btn" data-pdose-step="weight" data-dir="-1" aria-label="${isEn ? 'Decrease weight' : 'Bajar peso'}">−</button>
                <input id="pdose-weight" type="text" inputmode="decimal" class="field-input" value="15" placeholder="${isEn ? 'e.g. 15' : 'Ej: 15'}">
                <button type="button" class="ped-stepper__btn" data-pdose-step="weight" data-dir="1" aria-label="${isEn ? 'Increase weight' : 'Subir peso'}">+</button>
                <label for="pdose-weight-unit" class="sr-only">${isEn ? 'Weight unit' : 'Unidad de peso'}</label>
                <select id="pdose-weight-unit" class="field-unit-select">
                  <option value="kg" selected>kg</option>
                  <option value="lb">lb</option>
                </select>
              </div>
              <div class="preset-bar" style="margin-top:0.5rem;" role="group" aria-label="${isEn ? 'Quick weights' : 'Pesos rápidos'}">
                <span class="preset-bar__label">${isEn ? 'Quick:' : 'Rápido:'}</span>
                <button type="button" class="preset-btn" data-pdose-quick-wt="8">8 kg</button>
                <button type="button" class="preset-btn" data-pdose-quick-wt="12">12 kg</button>
                <button type="button" class="preset-btn" data-pdose-quick-wt="15">15 kg</button>
                <button type="button" class="preset-btn" data-pdose-quick-wt="20">20 kg</button>
                <button type="button" class="preset-btn" data-pdose-quick-wt="30">30 kg</button>
              </div>
            </div>

            <div id="pdose-input-age" class="oph-two-col" style="margin-top:0.65rem;" hidden>
              <div>
                <label for="pdose-age-years" class="field-hint">${isEn ? 'Years (0–19)' : 'Años (0–19)'}</label>
                <div class="ped-stepper ped-stepper--compact">
                  <button type="button" class="ped-stepper__btn" data-pdose-step="age-years" data-dir="-1" aria-label="${isEn ? 'Decrease years' : 'Restar un año'}">−</button>
                  <input id="pdose-age-years" type="text" inputmode="numeric" class="field-input" value="3">
                  <button type="button" class="ped-stepper__btn" data-pdose-step="age-years" data-dir="1" aria-label="${isEn ? 'Increase years' : 'Sumar un año'}">+</button>
                </div>
              </div>
              <div>
                <label for="pdose-age-months" class="field-hint">${isEn ? 'Months (0–11)' : 'Meses (0–11)'}</label>
                <div class="ped-stepper ped-stepper--compact">
                  <button type="button" class="ped-stepper__btn" data-pdose-step="age-months" data-dir="-1" aria-label="${isEn ? 'Decrease months' : 'Restar un mes'}">−</button>
                  <input id="pdose-age-months" type="text" inputmode="numeric" class="field-input" value="0">
                  <button type="button" class="ped-stepper__btn" data-pdose-step="age-months" data-dir="1" aria-label="${isEn ? 'Increase months' : 'Sumar un mes'}">+</button>
                </div>
              </div>
            </div>

            <div id="pdose-input-height" style="margin-top:0.65rem;" hidden>
              <label for="pdose-height" class="sr-only">${isEn ? 'Child length or height' : 'Longitud o talla del paciente'}</label>
              <div class="ped-stepper">
                <button type="button" class="ped-stepper__btn" data-pdose-step="height" data-dir="-1" aria-label="${isEn ? 'Decrease height' : 'Bajar talla'}">−</button>
                <input id="pdose-height" type="text" inputmode="decimal" class="field-input" value="96">
                <button type="button" class="ped-stepper__btn" data-pdose-step="height" data-dir="1" aria-label="${isEn ? 'Increase height' : 'Subir talla'}">+</button>
                <label for="pdose-height-unit" class="sr-only">${isEn ? 'Height unit' : 'Unidad de talla'}</label>
                <select id="pdose-height-unit" class="field-unit-select">
                  <option value="cm" selected>cm</option>
                  <option value="in">in</option>
                </select>
              </div>
            </div>

            <p id="pdose-est-chip" class="pdose-est-chip" hidden></p>
          </div>

          <details id="pdose-advanced" class="pdose-advanced">
            <summary>${isEn ? 'Adjust manually / custom parameters' : 'Ajustar manualmente / personalizado'}</summary>
            <div class="calc-form" style="gap:0.75rem;">
              <div class="field-group">
                <div class="field-header">
                  <label for="pdose-mgkg" class="field-label">${isEn ? 'Target dose' : 'Dosis objetivo'} (<span id="pdose-dose-unit-lbl">${isEn ? 'mg/kg/day' : 'mg/kg/día'}</span>)</label>
                  <div class="segmented-control" role="group" aria-label="${isEn ? 'Dose mode' : 'Modo de dosis'}">
                    <button type="button" class="segmented-control__btn" data-pdose-mode="per_day" aria-pressed="true">${isEn ? 'Per day' : 'Por día'}</button>
                    <button type="button" class="segmented-control__btn" data-pdose-mode="per_dose" aria-pressed="false">${isEn ? 'Per dose' : 'Por toma'}</button>
                  </div>
                </div>
                <div class="oph-two-col">
                  <div>
                    <input id="pdose-mgkg" type="text" inputmode="decimal" class="field-input" value="85">
                    <p class="field-hint">mg/kg</p>
                  </div>
                  <div>
                    <label for="pdose-interval" class="sr-only">${isEn ? 'Interval' : 'Intervalo'}</label>
                    <select id="pdose-interval" class="field-input">
                      <option value="4">${isEn ? 'Every 4 h (6×/day)' : 'Cada 4 hs (6/día)'}</option>
                      <option value="6">${isEn ? 'Every 6 h (4×/day)' : 'Cada 6 hs (4/día)'}</option>
                      <option value="8">${isEn ? 'Every 8 h (3×/day)' : 'Cada 8 hs (3/día)'}</option>
                      <option value="12" selected>${isEn ? 'Every 12 h (2×/day)' : 'Cada 12 hs (2/día)'}</option>
                      <option value="24">${isEn ? 'Every 24 h (1×/day)' : 'Cada 24 hs (1/día)'}</option>
                    </select>
                    <p class="field-hint">${isEn ? 'Interval' : 'Frecuencia'}</p>
                  </div>
                </div>
              </div>

              <div class="field-group">
                <span class="field-label">${isEn ? 'Suspension concentration (mg / mL)' : 'Concentración del jarabe / gotas'}</span>
                <div class="oph-two-col">
                  <div>
                    <label for="pdose-conc-mg" class="field-hint">${isEn ? 'Strength (mg)' : 'Miligramos (mg)'}</label>
                    <input id="pdose-conc-mg" type="text" inputmode="decimal" class="field-input" value="500">
                  </div>
                  <div>
                    <label for="pdose-conc-ml" class="field-hint">${isEn ? 'Per volume (mL)' : 'En volumen (mL)'}</label>
                    <input id="pdose-conc-ml" type="text" inputmode="decimal" class="field-input" value="5">
                  </div>
                </div>
              </div>

              <div class="oph-three-col">
                <div class="field-group">
                  <label for="pdose-max-day" class="field-hint">${isEn ? 'Max mg/day' : 'Tope mg/día'}</label>
                  <input id="pdose-max-day" type="text" inputmode="decimal" class="field-input" value="3000" placeholder="—">
                </div>
                <div class="field-group">
                  <label for="pdose-max-single" class="field-hint">${isEn ? 'Max mg/dose' : 'Tope mg/toma'}</label>
                  <input id="pdose-max-single" type="text" inputmode="decimal" class="field-input" value="1500" placeholder="—">
                </div>
                <div class="field-group">
                  <label for="pdose-days" class="field-hint">${isEn ? 'Duration (days)' : 'Días'}</label>
                  <input id="pdose-days" type="text" inputmode="decimal" class="field-input" value="7">
                </div>
              </div>
            </div>
          </details>

          <p id="pdose-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel" aria-live="polite">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Recommended volume per dose' : 'Volumen recomendado por toma'}</div>
          <div class="result-value-row">
            <span id="pdose-ml-dose" class="result-value">${isEn ? '6.4' : '6,4'}</span>
            <span class="result-unit">mL</span>
          </div>
          <div id="pdose-freq-text" class="result-ref">${isEn ? 'Weight: 15.0 kg' : 'Peso: 15,0 kg'}</div>
          <span id="pdose-badge" class="status-badge status-badge--ok"></span>
        </div>

        <div class="pdose-schedule-banner" role="group" aria-label="${isEn ? 'Dosing schedule' : 'Frecuencia y duración'}">
          <div class="pdose-schedule-pill">
            <span class="pdose-schedule-pill__label">${isEn ? 'How often' : 'Cada cuánto'}</span>
            <strong id="pdose-every-big" class="pdose-schedule-pill__val">${isEn ? 'Every 12 hours' : 'Cada 12 horas'}</strong>
            <span id="pdose-every-sub" class="pdose-schedule-pill__sub">${isEn ? '2 doses per day' : '2 tomas por día'}</span>
          </div>
          <div class="pdose-schedule-pill">
            <span class="pdose-schedule-pill__label">${isEn ? 'Duration' : 'Por cuántos días'}</span>
            <strong id="pdose-days-big" class="pdose-schedule-pill__val">${isEn ? 'For 7 days' : 'Por 7 días'}</strong>
            <span id="pdose-days-sub" class="pdose-schedule-pill__sub">${isEn ? 'Usual: 7–10 days' : 'Habitual: 7–10 días'}</span>
          </div>
        </div>

        <div class="pdose-range-grid" role="group" aria-label="${isEn ? 'Dose range per administration' : 'Rango de volumen por toma'}">
          <div class="pdose-range-card">
            <span class="pdose-range-card__label">${isEn ? 'Minimum' : 'Mínimo'}</span>
            <strong id="pdose-min-ml" class="pdose-range-card__vol">—</strong>
            <span id="pdose-min-meta" class="pdose-range-card__meta">—</span>
            <span id="pdose-min-cap" class="pdose-range-card__cap" hidden>${isEn ? 'Cap' : 'Tope'}</span>
          </div>
          <div class="pdose-range-card pdose-range-card--rec">
            <span class="pdose-range-card__label">${isEn ? 'Recommended' : 'Recomendado'}</span>
            <strong id="pdose-rec-ml" class="pdose-range-card__vol">—</strong>
            <span id="pdose-rec-meta" class="pdose-range-card__meta">—</span>
            <span id="pdose-rec-cap" class="pdose-range-card__cap" hidden>${isEn ? 'Cap' : 'Tope'}</span>
          </div>
          <div class="pdose-range-card">
            <span class="pdose-range-card__label">${isEn ? 'Maximum' : 'Máximo'}</span>
            <strong id="pdose-max-ml" class="pdose-range-card__vol">—</strong>
            <span id="pdose-max-meta" class="pdose-range-card__meta">—</span>
            <span id="pdose-max-cap" class="pdose-range-card__cap" hidden>${isEn ? 'Cap' : 'Tope'}</span>
          </div>
        </div>

        <p id="pdose-warn" class="ped-note" style="margin-top:0.85rem;border-color:var(--status-high-border);background:var(--status-high-bg);color:var(--status-high);" hidden></p>
        <p id="pdose-tip" class="ped-note" style="margin-top:0.65rem;" hidden></p>

        <div class="oph-metrics-grid oph-metrics-grid--3" style="margin-top:0.9rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Daily total (rec.)' : 'Total diario (rec.)'}</span>
            <span id="pdose-mg-day" class="oph-metric__val" style="font-size:0.95rem;">—</span>
            <span class="oph-metric__hint">${isEn ? '24-hour sum' : 'Suma 24 hs'}</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Course volume' : 'Volumen total'}</span>
            <span id="pdose-total-ml" class="oph-metric__val" style="font-size:0.95rem;">—</span>
            <span class="oph-metric__hint">${isEn ? 'Full treatment' : 'Curso completo'}</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Est. bottles' : 'Frascos aprox.'}</span>
            <span id="pdose-bottles" class="oph-metric__val" style="font-size:0.86rem;">—</span>
            <span class="oph-metric__hint">60 / 90 mL</span>
          </div>
        </div>

        <div class="formula-box" style="margin-top:0.9rem;">
          <div class="formula-box__label">${isEn ? 'Calculation (recommended)' : 'Cálculo (recomendado)'}</div>
          <code id="pdose-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="pdose-copy" class="btn btn--primary" data-copy-label>${isEn ? 'Copy dosing line' : 'Copiar indicación'}</button>
        </div>
      </div>
    </section>
  `;
}

function anionGapBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Anion Gap calculator' : 'Calculadora de Anion Gap'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Electrolytes &amp; albumin' : 'Ionograma y albúmina'}</h2>
        <p class="panel__subtitle">${isEn ? 'Includes Figge hypoalbuminemia correction and Delta-Delta ratio.' : 'Incluye corrección de Figge por albúmina y relación Delta-Delta.'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-ag-preset data-na="140" data-cl="104" data-hco3="24" data-alb="4.0">${isEn ? 'Normal' : 'Normal'}</button>
          <button type="button" class="preset-btn" data-ag-preset data-na="136" data-cl="98" data-hco3="12" data-alb="4.0">${isEn ? 'DKA' : 'CAD'}</button>
          <button type="button" class="preset-btn" data-ag-preset data-na="138" data-cl="104" data-hco3="16" data-alb="2.0">${isEn ? 'Low albumin' : 'Hipoalbuminemia'}</button>
          <button type="button" class="preset-btn" data-ag-preset data-na="138" data-cl="90" data-hco3="22" data-alb="4.0">${isEn ? 'Mixed' : 'Mixta'}</button>
        </div>

        <form id="ag-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="oph-three-col">
            <div class="field-group">
              <label for="ag-na" class="field-label">Na⁺</label>
              <input id="ag-na" type="text" inputmode="decimal" class="field-input" value="140">
              <p class="field-hint">mEq/L</p>
            </div>
            <div class="field-group">
              <label for="ag-cl" class="field-label">Cl⁻</label>
              <input id="ag-cl" type="text" inputmode="decimal" class="field-input" value="104">
              <p class="field-hint">mEq/L</p>
            </div>
            <div class="field-group">
              <label for="ag-hco3" class="field-label">HCO₃⁻</label>
              <input id="ag-hco3" type="text" inputmode="decimal" class="field-input" value="24">
              <p class="field-hint">mEq/L</p>
            </div>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="ag-alb" class="field-label">${isEn ? 'Serum albumin (optional)' : 'Albúmina sérica (opcional)'}</label>
              <span class="field-ref">${isEn ? 'Normal ≈ 4.0 g/dL' : 'Normal ≈ 4,0 g/dL'}</span>
            </div>
            <div class="input-unit-row">
              <input id="ag-alb" type="text" inputmode="decimal" class="field-input" value="4.0" placeholder="${isEn ? 'e.g. 4.0' : 'Ej: 4,0'}">
              <label for="ag-alb-unit" class="sr-only">${isEn ? 'Albumin unit' : 'Unidad de albúmina'}</label>
              <select id="ag-alb-unit" class="field-unit-select">
                <option value="g_dl" selected>g/dL</option>
                <option value="g_l">g/L</option>
              </select>
            </div>
          </div>
          <p id="ag-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div id="ag-main-label" class="result-label">${isEn ? 'Corrected Anion Gap (Figge)' : 'Anion Gap corregido (Figge)'}</div>
          <div class="result-value-row">
            <span id="ag-value" class="result-value">${isEn ? '12.0' : '12,0'}</span>
            <span class="result-unit">mEq/L</span>
          </div>
          <div class="result-ref">${isEn ? 'Reference range: 8–12 mEq/L' : 'Rango habitual: 8–12 mEq/L'}</div>
          <span id="ag-badge" class="status-badge status-badge--ok"></span>
          <p id="ag-desc" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <div class="oph-metrics-grid" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Uncorrected AG' : 'AG sin corregir'}</span>
            <span id="ag-raw" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">Na⁺ − (Cl⁻ + HCO₃⁻)</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Figge-corrected AG' : 'AG corregido (Figge)'}</span>
            <span id="ag-corr" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">+2.5 × (4 − Alb)</span>
          </div>
        </div>

        <div id="ag-delta-wrap" class="oph-metric" style="margin-top:0.85rem;" hidden>
          <span class="oph-metric__label">${isEn ? 'Delta-Delta analysis (ΔAG / ΔHCO₃⁻)' : 'Análisis Delta-Delta (ΔAG / ΔHCO₃⁻)'}</span>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.25rem;">
            <span class="oph-metric__val">${isEn ? 'Ratio:' : 'Relación:'} <span id="ag-delta-ratio">—</span></span>
            <span class="oph-metric__hint">${isEn ? 'Est. baseline HCO₃⁻:' : 'HCO₃⁻ previo est.:'} <strong id="ag-delta-prev">—</strong></span>
          </div>
          <span id="ag-delta-badge" class="status-badge" style="margin-top:0.45rem;align-self:flex-start;"></span>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Substitution' : 'Fórmula aplicada'}</div>
          <code id="ag-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="ag-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function correctedNaBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Corrected sodium calculator' : 'Calculadora de sodio corregido'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Serum sodium &amp; glucose' : 'Sodio sérico y glucemia'}</h2>
        <p class="panel__subtitle">${isEn ? 'Compares Katz (1.6) and Hillier (2.4) hyperglycemia correction factors.' : 'Compara los factores de corrección de Katz (1,6) y Hillier (2,4).'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-nacorr-preset data-na="132" data-glu="380">${isEn ? 'DKA 380' : 'CAD 380'}</button>
          <button type="button" class="preset-btn" data-nacorr-preset data-na="126" data-glu="820">${isEn ? 'HHS 820' : 'EHH 820'}</button>
          <button type="button" class="preset-btn" data-nacorr-preset data-na="138" data-glu="700">${isEn ? 'Occult ↑Na' : 'HiperNa oculta'}</button>
          <button type="button" class="preset-btn" data-nacorr-preset data-na="140" data-glu="95">${isEn ? 'Normal' : 'Normal'}</button>
        </div>

        <form id="nacorr-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="field-group">
            <div class="field-header">
              <label for="nacorr-na" class="field-label">${isEn ? 'Measured sodium (Na⁺)' : 'Sodio medido (Na⁺)'}</label>
              <span class="field-ref">mEq/L</span>
            </div>
            <input id="nacorr-na" type="text" inputmode="decimal" class="field-input" value="132">
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="nacorr-glu" class="field-label">${isEn ? 'Serum glucose' : 'Glucemia'}</label>
              <span class="field-ref">${isEn ? 'Ref.: 70–100 mg/dL' : 'Ref.: 70–100 mg/dL'}</span>
            </div>
            <div class="input-unit-row">
              <input id="nacorr-glu" type="text" inputmode="decimal" class="field-input" value="380">
              <label for="nacorr-glu-unit" class="sr-only">${isEn ? 'Glucose unit' : 'Unidad de glucosa'}</label>
              <select id="nacorr-glu-unit" class="field-unit-select">
                <option value="mg_dl" selected>mg/dL</option>
                <option value="mmol_l">mmol/L</option>
              </select>
            </div>
            <p class="field-hint">${isEn ? 'Equivalent:' : 'Equivalente:'} <span id="nacorr-glu-conv" class="mono">—</span></p>
          </div>
          <p id="nacorr-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Corrected Sodium (Na⁺)' : 'Sodio Corregido (Na⁺)'}</div>
          <div class="result-value-row">
            <span id="nacorr-value" class="result-value">${isEn ? '136.5' : '136,5'}</span>
            <span class="result-unit">mEq/L</span>
          </div>
          <div id="nacorr-src" class="result-ref"></div>
          <span id="nacorr-badge" class="status-badge status-badge--ok"></span>
          <p id="nacorr-desc" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <div class="oph-metrics-grid" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">Katz (1973) · +1.6</span>
            <span id="nacorr-katz" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">${isEn ? 'Typical 100–400 mg/dL' : 'Preferida 100–400 mg/dL'}</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">Hillier (1999) · +2.4</span>
            <span id="nacorr-hillier" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">${isEn ? 'Preferred > 400 mg/dL' : 'Preferida > 400 mg/dL'}</span>
          </div>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Comparison' : 'Comparación de fórmulas'}</div>
          <code id="nacorr-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="nacorr-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function fwdBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Free water deficit calculator' : 'Calculadora de déficit de agua libre'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Patient parameters' : 'Datos del paciente'}</h2>
        <p class="panel__subtitle">${isEn ? 'Estimates current free water deficit in hypernatremia.' : 'Estima el déficit actual de agua libre en estados de hipernatremia.'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-fwd-preset data-na="158" data-target="140" data-wt="65" data-profile="elderly_female">${isEn ? 'Elderly F 158' : 'M mayor 158'}</button>
          <button type="button" class="preset-btn" data-fwd-preset data-na="152" data-target="140" data-wt="75" data-profile="adult_male">${isEn ? 'Adult M 152' : 'H adulto 152'}</button>
          <button type="button" class="preset-btn" data-fwd-preset data-na="166" data-target="140" data-wt="70" data-profile="elderly_male">${isEn ? 'Severe 166' : 'Severa 166'}</button>
        </div>

        <form id="fwd-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="fwd-na" class="field-label">${isEn ? 'Current Na⁺' : 'Sodio actual'}</label>
              <input id="fwd-na" type="text" inputmode="decimal" class="field-input" value="156">
              <p class="field-hint">mEq/L</p>
            </div>
            <div class="field-group">
              <label for="fwd-target" class="field-label">${isEn ? 'Target Na⁺' : 'Sodio objetivo'}</label>
              <input id="fwd-target" type="text" inputmode="decimal" class="field-input" value="140">
              <p class="field-hint">130–150 mEq/L</p>
            </div>
          </div>

          <div class="field-group">
            <label for="fwd-weight" class="field-label">${isEn ? 'Body weight' : 'Peso corporal'}</label>
            <div class="input-unit-row">
              <input id="fwd-weight" type="text" inputmode="decimal" class="field-input" value="70">
              <label for="fwd-weight-unit" class="sr-only">${isEn ? 'Weight unit' : 'Unidad de peso'}</label>
              <select id="fwd-weight-unit" class="field-unit-select">
                <option value="kg" selected>kg</option>
                <option value="lb">lb</option>
              </select>
            </div>
          </div>

          <div class="field-group">
            <label for="fwd-profile" class="field-label">${isEn ? 'TBW profile (factor)' : 'Perfil de agua corporal total (ACT)'}</label>
            <select id="fwd-profile" class="field-input">
              <option value="adult_male" selected>${isEn ? 'Adult male (0.60)' : 'Adulto varón (0,60)'}</option>
              <option value="adult_female">${isEn ? 'Adult female (0.50)' : 'Adulta mujer (0,50)'}</option>
              <option value="elderly_male">${isEn ? 'Elderly male (0.50)' : 'Anciano varón (0,50)'}</option>
              <option value="elderly_female">${isEn ? 'Elderly female (0.45)' : 'Anciana mujer (0,45)'}</option>
              <option value="child">${isEn ? 'Child (0.60)' : 'Niño (0,60)'}</option>
            </select>
          </div>
          <p id="fwd-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Free Water Deficit' : 'Déficit de Agua Libre'}</div>
          <div class="result-value-row">
            <span id="fwd-value" class="result-value">${isEn ? '4.80' : '4,80'}</span>
            <span class="result-unit">L</span>
          </div>
          <div class="result-ref"><span id="fwd-ml">4800 mL</span></div>
          <span id="fwd-badge" class="status-badge status-badge--warn"></span>
          <p id="fwd-desc" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <div class="oph-metrics-grid oph-metrics-grid--3" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Est. TBW' : 'ACT estimada'}</span>
            <span id="fwd-tbw" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">${isEn ? 'Weight × factor' : 'Peso × factor'}</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Min. safe time' : 'Tiempo mín. seguro'}</span>
            <span id="fwd-hours" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">≤ 10 mEq/L / 24h</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Avg. hourly rate' : 'Ritmo orientativo'}</span>
            <span id="fwd-rate" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">${isEn ? 'Deficit only' : 'Solo déficit'}</span>
          </div>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Substitution' : 'Fórmula aplicada'}</div>
          <code id="fwd-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="fwd-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function cgBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Cockcroft-Gault creatinine clearance calculator' : 'Calculadora de clearance de creatinina Cockcroft-Gault'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Adult parameters' : 'Parámetros del paciente adulto'}</h2>
        <p class="panel__subtitle">${isEn ? 'Compares actual, ideal (Devine), and adjusted body weight (AjBW).' : 'Compara peso real (ABW), ideal (Devine) y ajustado (AjBW).'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-cg-preset data-age="55" data-sex="male" data-wt="75" data-ht="175" data-cr="1.0">${isEn ? 'Normal' : 'Normopeso'}</button>
          <button type="button" class="preset-btn" data-cg-preset data-age="60" data-sex="male" data-wt="118" data-ht="172" data-cr="1.1">${isEn ? 'Obesity' : 'Obesidad'}</button>
          <button type="button" class="preset-btn" data-cg-preset data-age="82" data-sex="female" data-wt="48" data-ht="158" data-cr="0.9">${isEn ? 'Low wt 82y F' : 'Bajo peso 82a F'}</button>
          <button type="button" class="preset-btn" data-cg-preset data-age="74" data-sex="male" data-wt="70" data-ht="170" data-cr="2.4">${isEn ? 'CKD 74y M' : 'ERC 74a M'}</button>
        </div>

        <form id="cg-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="oph-two-col">
            <div class="field-group">
              <span class="field-label">${isEn ? 'Biological sex' : 'Sexo'}</span>
              <div class="segmented-control ped-sex-toggle" role="group">
                <button type="button" class="segmented-control__btn" data-cg-sex="male" aria-pressed="true">${isEn ? 'Male' : 'Masculino'}</button>
                <button type="button" class="segmented-control__btn" data-cg-sex="female" aria-pressed="false">${isEn ? 'Female' : 'Femenino'}</button>
              </div>
            </div>
            <div class="field-group">
              <label for="cg-age" class="field-label">${isEn ? 'Age' : 'Edad'}</label>
              <input id="cg-age" type="text" inputmode="decimal" class="field-input" value="55">
              <p class="field-hint">18–115 ${isEn ? 'years' : 'años'}</p>
            </div>
          </div>

          <div class="oph-two-col">
            <div class="field-group">
              <label for="cg-wt" class="field-label">${isEn ? 'Weight' : 'Peso real'}</label>
              <div class="input-unit-row">
                <input id="cg-wt" type="text" inputmode="decimal" class="field-input" value="75">
                <select id="cg-wt-unit" class="field-unit-select"><option value="kg" selected>kg</option><option value="lb">lb</option></select>
              </div>
            </div>
            <div class="field-group">
              <label for="cg-ht" class="field-label">${isEn ? 'Height (optional)' : 'Talla (opcional)'}</label>
              <div class="input-unit-row">
                <input id="cg-ht" type="text" inputmode="decimal" class="field-input" value="175">
                <select id="cg-ht-unit" class="field-unit-select"><option value="cm" selected>cm</option><option value="in">in</option></select>
              </div>
            </div>
          </div>

          <div class="field-group">
            <label for="cg-cr" class="field-label">${isEn ? 'Serum creatinine' : 'Creatinina sérica'}</label>
            <div class="input-unit-row">
              <input id="cg-cr" type="text" inputmode="decimal" class="field-input" value="1.0">
              <select id="cg-cr-unit" class="field-unit-select"><option value="mg_dl" selected>mg/dL</option><option value="umol_l">µmol/L</option></select>
            </div>
          </div>
          <p id="cg-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Recommended CrCl (Cockcroft-Gault)' : 'Clearance recomendado (Cockcroft-Gault)'}</div>
          <div class="result-value-row">
            <span id="cg-value" class="result-value">—</span>
            <span class="result-unit">mL/min</span>
          </div>
          <div class="result-ref"><strong id="cg-rec">—</strong></div>
          <span id="cg-badge" class="status-badge"></span>
          <p id="cg-rec-reason" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <div class="oph-metrics-grid oph-metrics-grid--3" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Actual (ABW)' : 'Peso real (ABW)'}</span>
            <span id="cg-abw" class="oph-metric__val" style="font-size:0.9rem;">—</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Ideal (IBW)' : 'Peso ideal (IBW)'}</span>
            <span id="cg-ibw" class="oph-metric__val" style="font-size:0.9rem;">—</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Adjusted (AjBW)' : 'Ajustado (AjBW)'}</span>
            <span id="cg-ajbw" class="oph-metric__val" style="font-size:0.9rem;">—</span>
          </div>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Substitution' : 'Fórmula aplicada'}</div>
          <code id="cg-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="cg-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function fenaBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'FENa and FEUrea calculator' : 'Calculadora de FENa y FEUrea'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Plasma &amp; urine labs' : 'Laboratorio en plasma y orina'}</h2>
        <p class="panel__subtitle">${isEn ? 'Optional urea/BUN unlocks FEUrea (useful on diuretics).' : 'Ingresá urea/BUN para calcular FEUrea (útil bajo diuréticos).'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-fena-preset data-pna="140" data-una="12" data-pcr="2.0" data-ucr="180" data-purea="110" data-uurea="1600">${isEn ? 'Prerenal' : 'Prerrenal'}</button>
          <button type="button" class="preset-btn" data-fena-preset data-pna="136" data-una="65" data-pcr="3.2" data-ucr="40" data-purea="90" data-uurea="750">${isEn ? 'ATN' : 'NTA intrínseca'}</button>
          <button type="button" class="preset-btn" data-fena-preset data-pna="138" data-una="48" data-pcr="2.0" data-ucr="26" data-purea="110" data-uurea="340">${isEn ? 'On diuretics' : 'Con diuréticos'}</button>
        </div>

        <form id="fena-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="fena-pna" class="field-label">${isEn ? 'Serum Na⁺' : 'Na⁺ sérico'}</label>
              <input id="fena-pna" type="text" inputmode="decimal" class="field-input" value="140">
              <p class="field-hint">mEq/L</p>
            </div>
            <div class="field-group">
              <label for="fena-una" class="field-label">${isEn ? 'Urine Na⁺' : 'Na⁺ urinario'}</label>
              <input id="fena-una" type="text" inputmode="decimal" class="field-input" value="12">
              <p class="field-hint">mEq/L</p>
            </div>
          </div>

          <div class="oph-two-col">
            <div class="field-group">
              <label for="fena-pcr" class="field-label">${isEn ? 'Serum Cr' : 'Creatinina sérica'}</label>
              <div class="input-unit-row">
                <input id="fena-pcr" type="text" inputmode="decimal" class="field-input" value="2.0">
                <select id="fena-pcr-unit" class="field-unit-select"><option value="mg_dl" selected>mg/dL</option><option value="umol_l">µmol/L</option></select>
              </div>
            </div>
            <div class="field-group">
              <label for="fena-ucr" class="field-label">${isEn ? 'Urine Cr' : 'Creatinina urinaria'}</label>
              <div class="input-unit-row">
                <input id="fena-ucr" type="text" inputmode="decimal" class="field-input" value="180">
                <select id="fena-ucr-unit" class="field-unit-select"><option value="mg_dl" selected>mg/dL</option><option value="mmol_l">mmol/L</option></select>
              </div>
            </div>
          </div>

          <div class="field-group" style="border-top:1px solid var(--border);padding-top:0.85rem;">
            <div class="field-header">
              <span class="field-label">${isEn ? 'FEUrea (optional)' : 'FEUrea (opcional)'}</span>
              <div style="display:flex;gap:0.35rem;">
                <select id="fena-urea-type" class="ped-select-compact"><option value="urea" selected>Urea</option><option value="bun">BUN</option></select>
                <select id="fena-urea-unit" class="ped-select-compact"><option value="mg_dl" selected>mg/dL</option><option value="mmol_l">mmol/L</option></select>
              </div>
            </div>
            <div class="oph-two-col">
              <div>
                <label for="fena-purea" class="field-hint">${isEn ? 'Serum Urea/BUN' : 'Urea/BUN sérica'}</label>
                <input id="fena-purea" type="text" inputmode="decimal" class="field-input" value="110" placeholder="—">
              </div>
              <div>
                <label for="fena-uurea" class="field-hint">${isEn ? 'Urine Urea/BUN' : 'Urea/BUN urinaria'}</label>
                <input id="fena-uurea" type="text" inputmode="decimal" class="field-input" value="1600" placeholder="—">
              </div>
            </div>
          </div>
          <p id="fena-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Fractional Excretion of Sodium (FENa)' : 'Excreción Fraccional de Sodio (FENa)'}</div>
          <div class="result-value-row">
            <span id="fena-value" class="result-value">—</span>
            <span class="result-unit">%</span>
          </div>
          <span id="fena-badge" class="status-badge"></span>
          <p id="fena-desc" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <div class="oph-metric" style="margin-top:1rem;">
          <span class="oph-metric__label">${isEn ? 'Fractional Excretion of Urea (FEUrea)' : 'Excreción Fraccional de Urea (FEUrea)'}</span>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.2rem;">
            <span id="feurea-value" class="oph-metric__val">—</span>
            <span id="feurea-badge" class="status-badge"></span>
          </div>
          <p id="feurea-desc" class="oph-metric__hint" style="margin-top:0.35rem;"></p>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Formula' : 'Fórmula FENa'}</div>
          <code id="fena-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="fena-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function qtcBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Corrected QT interval calculator' : 'Calculadora de intervalo QT corregido'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'ECG measurements' : 'Mediciones del ECG'}</h2>
        <p class="panel__subtitle">${isEn ? 'Compares Bazett, Fridericia, Framingham, and Hodges.' : 'Compara Bazett, Fridericia, Framingham y Hodges.'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-qtc-preset data-qt="390" data-hr="70" data-sex="male">${isEn ? 'Normal' : 'Normal'}</button>
          <button type="button" class="preset-btn" data-qtc-preset data-qt="340" data-hr="120" data-sex="male">${isEn ? 'Tachycardia 120' : 'Taquicardia 120'}</button>
          <button type="button" class="preset-btn" data-qtc-preset data-qt="460" data-hr="48" data-sex="male">${isEn ? 'Bradycardia 48' : 'Bradicardia 48'}</button>
          <button type="button" class="preset-btn" data-qtc-preset data-qt="490" data-hr="68" data-sex="female">${isEn ? 'Prolonged 490' : 'Prolongado 490'}</button>
        </div>

        <form id="qtc-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="field-group">
            <span class="field-label">${isEn ? 'Biological sex (cutoffs)' : 'Sexo (límites de corte)'}</span>
            <div class="segmented-control ped-sex-toggle" role="group">
              <button type="button" class="segmented-control__btn" data-qtc-sex="male" aria-pressed="true">${isEn ? 'Male (≤450 ms)' : 'Varón (≤450 ms)'}</button>
              <button type="button" class="segmented-control__btn" data-qtc-sex="female" aria-pressed="false">${isEn ? 'Female (≤460 ms)' : 'Mujer (≤460 ms)'}</button>
            </div>
          </div>

          <div class="field-group">
            <div class="field-header">
              <label for="qtc-qt" class="field-label">${isEn ? 'Measured QT interval' : 'Intervalo QT medido'}</label>
              <span class="field-ref">150–800 ms</span>
            </div>
            <input id="qtc-qt" type="text" inputmode="decimal" class="field-input" value="390">
          </div>

          <div class="field-group">
            <div class="field-header">
              <span class="field-label">${isEn ? 'Rate input' : 'Frecuencia / RR'}</span>
              <div class="segmented-control" role="group">
                <button type="button" class="segmented-control__btn" data-qtc-mode="hr" aria-pressed="true">${isEn ? 'HR (bpm)' : 'FC (lpm)'}</button>
                <button type="button" class="segmented-control__btn" data-qtc-mode="rr" aria-pressed="false">RR (ms)</button>
              </div>
            </div>
            <div id="qtc-hr-wrap">
              <input id="qtc-hr" type="text" inputmode="decimal" class="field-input" value="70" placeholder="${isEn ? 'e.g. 70' : 'Ej: 70'}">
            </div>
            <div id="qtc-rr-wrap" hidden>
              <input id="qtc-rr" type="text" inputmode="decimal" class="field-input" value="857" placeholder="${isEn ? 'e.g. 857' : 'Ej: 857'}">
            </div>
          </div>
          <p id="qtc-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Corrected QT (QTc)' : 'QT Corregido (QTc)'}</div>
          <div class="result-value-row">
            <span id="qtc-value" class="result-value">—</span>
            <span class="result-unit">ms</span>
          </div>
          <div id="qtc-src" class="result-ref"></div>
          <span id="qtc-badge" class="status-badge"></span>
          <p id="qtc-desc" class="field-hint" style="margin-top:0.65rem;"></p>
        </div>

        <p id="qtc-rate-note" class="ped-note" style="margin-top:0.85rem;" hidden></p>

        <div class="oph-metrics-grid" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">Bazett (QT / √RR)</span>
            <span id="qtc-baz" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">${isEn ? 'Best at 60–100 bpm' : 'Ideal 60–100 lpm'}</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">Fridericia (QT / ∛RR)</span>
            <span id="qtc-fri" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">${isEn ? 'Better at extreme HR' : 'Mejor en FC extrema'}</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">Framingham</span>
            <span id="qtc-fra" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">QT + 154·(1 − RR)</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">Hodges</span>
            <span id="qtc-hod" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">QT + 1.75·(HR − 60)</span>
          </div>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="qtc-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

function coBody(isEn) {
  return `
    <section class="calc-layout" aria-label="${isEn ? 'Cardiac output and index calculator' : 'Calculadora de gasto e índice cardíaco'}">
      <div class="panel">
        <h2 class="panel__title">${isEn ? 'Hemodynamic inputs' : 'Parámetros hemodinámicos'}</h2>
        <p class="panel__subtitle">${isEn ? 'Enter SV and HR. Height/weight unlock CI (Mosteller); MAP/CVP unlock SVR.' : 'Ingresá VS y FC. Peso/talla calculan IC (Mosteller); PAM/PVC calculan RVS.'}</p>

        <div class="preset-bar" role="group" aria-label="${isEn ? 'Examples' : 'Ejemplos'}">
          <span class="preset-bar__label">${isEn ? 'Examples' : 'Ejemplos'}</span>
          <button type="button" class="preset-btn" data-co-preset data-sv="70" data-hr="72" data-wt="70" data-ht="172" data-map="85" data-cvp="6">${isEn ? 'Normal' : 'Normal'}</button>
          <button type="button" class="preset-btn" data-co-preset data-sv="35" data-hr="105" data-wt="75" data-ht="172" data-map="62" data-cvp="16">${isEn ? 'Cardiogenic shock' : 'Shock cardiogénico'}</button>
          <button type="button" class="preset-btn" data-co-preset data-sv="85" data-hr="115" data-wt="70" data-ht="170" data-map="60" data-cvp="4">${isEn ? 'Hyperdynamic' : 'Séptico hiperdin.'}</button>
          <button type="button" class="preset-btn" data-co-preset data-sv="105" data-hr="48" data-wt="72" data-ht="178" data-map="82" data-cvp="5">${isEn ? 'Athlete' : 'Atleta'}</button>
        </div>

        <form id="co-form" class="calc-form" novalidate onsubmit="return false;">
          <div class="oph-two-col">
            <div class="field-group">
              <label for="co-sv" class="field-label">${isEn ? 'Stroke volume (SV)' : 'Volumen sistólico (VS)'}</label>
              <input id="co-sv" type="text" inputmode="decimal" class="field-input" value="70">
              <p class="field-hint">mL (${isEn ? 'normal 60–100' : 'ref. 60–100'})</p>
            </div>
            <div class="field-group">
              <label for="co-hr" class="field-label">${isEn ? 'Heart rate (HR)' : 'Frecuencia cardíaca (FC)'}</label>
              <input id="co-hr" type="text" inputmode="decimal" class="field-input" value="72">
              <p class="field-hint">${isEn ? 'bpm' : 'lpm'}</p>
            </div>
          </div>

          <div class="oph-two-col">
            <div class="field-group">
              <label for="co-wt" class="field-label">${isEn ? 'Weight (optional)' : 'Peso (opcional)'}</label>
              <input id="co-wt" type="text" inputmode="decimal" class="field-input" value="70">
              <p class="field-hint">kg</p>
            </div>
            <div class="field-group">
              <label for="co-ht" class="field-label">${isEn ? 'Height (optional)' : 'Talla (opcional)'}</label>
              <input id="co-ht" type="text" inputmode="decimal" class="field-input" value="172">
              <p class="field-hint">cm</p>
            </div>
          </div>

          <div class="oph-two-col">
            <div class="field-group">
              <label for="co-map" class="field-label">${isEn ? 'MAP (optional)' : 'PAM (opcional)'}</label>
              <input id="co-map" type="text" inputmode="decimal" class="field-input" value="85">
              <p class="field-hint">mmHg</p>
            </div>
            <div class="field-group">
              <label for="co-cvp" class="field-label">${isEn ? 'CVP (optional)' : 'PVC (opcional)'}</label>
              <input id="co-cvp" type="text" inputmode="decimal" class="field-input" value="6">
              <p class="field-hint">mmHg</p>
            </div>
          </div>
          <p id="co-error" class="field-message" role="alert" hidden></p>
        </form>
      </div>

      <div class="panel">
        <div class="result-primary">
          <div class="result-label">${isEn ? 'Cardiac Output (CO)' : 'Gasto Cardíaco (GC)'}</div>
          <div class="result-value-row">
            <span id="co-value" class="result-value">${isEn ? '5.04' : '5,04'}</span>
            <span class="result-unit">L/min</span>
          </div>
          <div class="result-ref">${isEn ? 'Typical resting CO: 4.0–8.0 L/min' : 'Gasto habitual en reposo: 4,0–8,0 L/min'}</div>
          <span id="co-badge" class="status-badge status-badge--ok"></span>
        </div>

        <div class="oph-metrics-grid oph-metrics-grid--3" style="margin-top:1rem;">
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'Cardiac Index (CI)' : 'Índice Cardíaco (IC)'}</span>
            <span id="co-ci" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">Ref. 2.5–4.0</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'BSA (Mosteller)' : 'Superficie corporal'}</span>
            <span id="co-bsa" class="oph-metric__val">—</span>
            <span class="oph-metric__hint">√(cm × kg / 3600)</span>
          </div>
          <div class="oph-metric">
            <span class="oph-metric__label">${isEn ? 'SVR' : 'RVS'}</span>
            <span id="co-svr" class="oph-metric__val" style="font-size:0.92rem;">—</span>
            <span id="co-svr-hint" class="oph-metric__hint">—</span>
          </div>
        </div>

        <div class="formula-box" style="margin-top:1rem;">
          <div class="formula-box__label">${isEn ? 'Formula' : 'Fórmula aplicada'}</div>
          <code id="co-formula-live" class="formula-box__code"></code>
        </div>

        <div class="ped-actions-row">
          <button type="button" id="co-copy" class="btn btn--secondary" data-copy-label>${isEn ? 'Copy result' : 'Copiar resultado'}</button>
        </div>
      </div>
    </section>
  `;
}

const PAGES = [
  {
    activeKey: 'ped', anchorEs: 'pediatria', anchorEn: 'pediatrics',
    specialtyEs: 'Pediatría', specialtyEn: 'Pediatrics',
    slugEs: 'dosis-pediatrica-peso', slugEn: 'pediatric-weight-dosing',
    scripts: ['/assets/js/who-lms-data.js', '/assets/js/pediatria-dosis.js'],
    es: {
      title: 'Calculadora de Dosis Pediátrica por Peso, Edad o Talla (mL/toma) | CalcFisio',
      description: 'Calculá dosis pediátricas en mL por toma (mínimo, recomendado y máximo) usando solo peso, edad o talla (estimación P50 OMS), frecuencia y días.',
      breadcrumb: 'Dosis Pediátrica',
      h1: 'Dosis Pediátrica Simplificada',
      lead: 'Elegí el fármaco e ingresá solo el peso, la edad o la talla para ver el volumen mínimo, recomendado y máximo por toma, cada cuánto darlo y por cuántos días.',
      body: pdoseBody(false),
      didactic: `
        <h2>Cómo se obtiene el rango de dosis</h2>
        <p><code>mL por toma = (Peso [kg] × Dosis [mg/kg/toma]) ÷ Concentración [mg/mL]</code></p>
        <p>La calculadora muestra simultáneamente el extremo <strong>mínimo</strong>, el valor <strong>recomendado</strong> y el <strong>máximo</strong> habitual de cada fármaco, aplicando siempre el tope de seguridad del adulto si el peso es alto.</p>
        <h3>Peso estimado por edad o talla</h3>
        <ul>
          <li><strong>Estimación OMS P50:</strong> si no tenés el peso real a mano, al elegir <em>Edad</em> o <em>Talla</em> se usa la mediana OMS (promedio niño/niña). Confirmá siempre con el peso real cuando esté disponible.</li>
          <li><strong>Gotas concentradas:</strong> no asumas equivalencias de gotas/mL; dosificá siempre con jeringa oral en mL o el gotero calibrado del envase original.</li>
        </ul>
      `,
      disclaimer: 'Herramienta exclusivamente educativa. Verificá siempre indicación, edad mínima, alergias, función renal y prospecto/concentración comercial exacta antes de prescribir o administrar.'
    },
    en: {
      title: 'Simplified Pediatric Dosing Calculator (Weight, Age or Height to mL) | CalcFisio',
      description: 'Compute pediatric liquid dosing (minimum, recommended, and maximum mL per dose) from weight, age, or height (WHO P50 estimate), plus frequency and days.',
      breadcrumb: 'Pediatric Dosing',
      h1: 'Simplified Pediatric Dosing',
      lead: 'Pick a medication and enter just weight, age, or height to get minimum, recommended, and maximum mL per dose, how often to give it, and for how many days.',
      body: pdoseBody(true),
      didactic: `
        <h2>How the dosing range is calculated</h2>
        <p><code>mL per dose = (Weight [kg] × Dose [mg/kg/dose]) ÷ Concentration [mg/mL]</code></p>
        <p>Every preset displays the <strong>minimum</strong>, <strong>recommended</strong>, and <strong>maximum</strong> per-dose volume side by side while automatically enforcing adult safety caps.</p>
        <h3>Estimated weight from age or height</h3>
        <ul>
          <li><strong>WHO P50 estimate:</strong> when actual weight is unavailable, selecting <em>Age</em> or <em>Height</em> uses the WHO median (boys/girls average). Always confirm with measured weight when available.</li>
          <li><strong>Oral drops:</strong> always measure with an oral syringe in mL or confirm the exact package dropper calibration.</li>
        </ul>
      `,
      disclaimer: 'Educational tool only. Always verify indication, minimum age, allergies, renal function, and exact local formulation before prescribing or administering.'
    }
  },
  {
    activeKey: 'med', anchorEs: 'medio-interno', anchorEn: 'internal-milieu',
    specialtyEs: 'Medio Interno', specialtyEn: 'Internal Milieu',
    slugEs: 'anion-gap', slugEn: 'anion-gap',
    scripts: ['/assets/js/medio-interno.js'],
    es: {
      title: 'Calculadora de Anion Gap (Brecha Aniónica), Figge y Delta-Delta | CalcFisio',
      description: 'Calculá el Anion Gap sérico corregido por albúmina (fórmula de Figge) y la relación Delta-Delta para trastornos ácido-base mixtos.',
      breadcrumb: 'Anion Gap (Brecha Aniónica)',
      h1: 'Anion Gap (Brecha Aniónica)',
      lead: 'Evaluá la brecha aniónica sérica, el ajuste por hipoalbuminemia (Figge) y el análisis Delta-Delta para detectar trastornos ácido-base mixtos.',
      body: anionGapBody(false),
      didactic: `
        <h2>Fórmulas utilizadas</h2>
        <p><code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code> (referencia habitual: 8–12 mEq/L).</p>
        <p><strong>Corrección por albúmina (Figge):</strong> <code>AG corregido = AG + 2,5 × (4,0 − Albúmina [g/dL])</code>. Cada 1 g/dL que desciende la albúmina reduce el AG medido en ~2,5 mEq/L y puede enmascarar una acidosis láctica o cetoacidosis.</p>
        <p><strong>Relación Delta-Delta:</strong> <code>ΔAG / ΔHCO₃⁻ = (AGcorr − 12) / (24 − HCO₃⁻)</code>.</p>
      `,
      disclaimer: 'Herramienta educativa. Interpretar siempre junto con gasometría arterial/venosa (pH, pCO₂), lactato y contexto clínico.'
    },
    en: {
      title: 'Anion Gap Calculator (Albumin-Corrected & Delta-Delta) | CalcFisio',
      description: 'Calculate serum anion gap with Figge albumin correction and automatic Delta-Delta ratio for mixed acid-base disorders.',
      breadcrumb: 'Anion Gap',
      h1: 'Anion Gap Calculator',
      lead: 'Evaluate serum anion gap with Figge hypoalbuminemia adjustment and Delta-Delta ratio for mixed acid-base analysis.',
      body: anionGapBody(true),
      didactic: `
        <h2>Formulas</h2>
        <p><code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code> (typical reference: 8–12 mEq/L).</p>
        <p><strong>Figge correction:</strong> <code>Corrected AG = AG + 2.5 × (4.0 − Albumin [g/dL])</code>.</p>
        <p><strong>Delta-Delta:</strong> <code>ΔAG / ΔHCO₃⁻ = (Corrected AG − 12) / (24 − HCO₃⁻)</code>.</p>
      `,
      disclaimer: 'Educational tool. Always correlate with blood gas (pH, pCO₂), lactate, ketones, and clinical assessment.'
    }
  },
  {
    activeKey: 'med', anchorEs: 'medio-interno', anchorEn: 'internal-milieu',
    specialtyEs: 'Medio Interno', specialtyEn: 'Internal Milieu',
    slugEs: 'sodio-corregido-glucemia', slugEn: 'corrected-sodium',
    scripts: ['/assets/js/medio-interno.js'],
    es: {
      title: 'Calculadora de Sodio Corregido por Glucemia (Katz y Hillier) | CalcFisio',
      description: 'Calculá el sodio sérico corregido en hiperglucemia comparando las fórmulas de Katz (1,6) y Hillier (2,4) en mg/dL o mmol/L.',
      breadcrumb: 'Sodio Corregido',
      h1: 'Sodio Corregido por Glucemia',
      lead: 'Estimá la natremia real frente a hiperglucemia comparando los factores de Katz (1973) y Hillier (1999).',
      body: correctedNaBody(false),
      didactic: `
        <h2>Por qué corregir el sodio en hiperglucemia</h2>
        <p>La glucosa elevada aumenta la tonicidad extracelular y atrae agua desde el espacio intracelular, diluyendo el sodio plasmático (hiponatremia translocacional).</p>
        <p><code>Katz: Na⁺ + 1,6 × ((Glucemia − 100) / 100)</code> · <code>Hillier: Na⁺ + 2,4 × ((Glucemia − 100) / 100)</code> (preferida si glucemia &gt; 400 mg/dL).</p>
      `,
      disclaimer: 'Herramienta educativa. Monitorear la natremia seriada durante la reposición de fluidos e insulina.'
    },
    en: {
      title: 'Corrected Sodium Calculator for Hyperglycemia (Katz & Hillier) | CalcFisio',
      description: 'Estimate true serum sodium in hyperglycemia comparing Katz (1.6) and Hillier (2.4) formulas in mg/dL or mmol/L.',
      breadcrumb: 'Corrected Sodium',
      h1: 'Corrected Sodium for Hyperglycemia',
      lead: 'Estimate true serum sodium after accounting for osmotic water shift using Katz (1973) and Hillier (1999).',
      body: correctedNaBody(true),
      didactic: `
        <h2>Why glucose lowers measured sodium</h2>
        <p>Hyperglycemia draws intracellular water into the extracellular compartment, diluting serum Na⁺ (translocational hyponatremia).</p>
        <p><code>Katz: Na⁺ + 1.6 × ((Glucose − 100) / 100)</code> · <code>Hillier: Na⁺ + 2.4 × ((Glucose − 100) / 100)</code> (preferred when glucose &gt; 400 mg/dL).</p>
      `,
      disclaimer: 'Educational tool. Follow serial serum sodium closely during fluid and insulin therapy.'
    }
  },
  {
    activeKey: 'med', anchorEs: 'medio-interno', anchorEn: 'internal-milieu',
    specialtyEs: 'Medio Interno', specialtyEn: 'Internal Milieu',
    slugEs: 'deficit-agua-libre', slugEn: 'free-water-deficit',
    scripts: ['/assets/js/medio-interno.js'],
    es: {
      title: 'Calculadora de Déficit de Agua Libre en Hipernatremia | CalcFisio',
      description: 'Calculá el déficit de agua libre en litros y mL según peso, perfil de agua corporal total (ACT) y sodio objetivo con ritmo seguro orientativo.',
      breadcrumb: 'Déficit de Agua Libre',
      h1: 'Déficit de Agua Libre',
      lead: 'Estimá el volumen de agua libre necesario para descender el sodio plasmático al objetivo, con ritmo seguro orientativo en hipernatremia crónica.',
      body: fwdBody(false),
      didactic: `
        <h2>Fórmula clásica</h2>
        <p><code>Déficit (L) = ACT × ((Na⁺ actual / Na⁺ objetivo) − 1)</code></p>
        <p>Factores habituales de agua corporal total (ACT): varón adulto <strong>0,60</strong>, mujer adulta o anciano <strong>0,50</strong>, anciana <strong>0,45</strong>, niño <strong>0,60</strong>.</p>
        <p>Esta ecuación estima solo el déficit acumulado; deben sumarse las pérdidas urinarias e insensibles continuas y vigilar la natremia frecuentemente.</p>
      `,
      disclaimer: 'Herramienta educativa. En hipernatremia crónica evitar descensos > 10 mEq/L en 24 h para prevenir edema cerebral.'
    },
    en: {
      title: 'Free Water Deficit Calculator for Hypernatremia | CalcFisio',
      description: 'Calculate free water deficit (L and mL) from serum sodium, body weight, and TBW factor with an educational chronic correction rate.',
      breadcrumb: 'Free Water Deficit',
      h1: 'Free Water Deficit',
      lead: 'Estimate water replacement needed to reach target serum sodium along with a safe chronic hypernatremia pace check.',
      body: fwdBody(true),
      didactic: `
        <h2>Formula</h2>
        <p><code>Deficit (L) = TBW × ((Current Na⁺ / Target Na⁺) − 1)</code></p>
        <p>Typical TBW fractions: adult male <strong>0.60</strong>, adult female / elderly male <strong>0.50</strong>, elderly female <strong>0.45</strong>, child <strong>0.60</strong>.</p>
      `,
      disclaimer: 'Educational tool. Ongoing losses are not included; limit chronic correction to ≤ 10 mEq/L per 24 h and recheck Na⁺ frequently.'
    }
  },
  {
    activeKey: 'clin', anchorEs: 'clinica', anchorEn: 'internal-medicine',
    specialtyEs: 'Clínica Médica', specialtyEn: 'Internal Medicine',
    slugEs: 'clearance-creatinina-cockcroft-gault', slugEn: 'cockcroft-gault-creatinine-clearance',
    scripts: ['/assets/js/clinica-medica.js'],
    es: {
      title: 'Calculadora Cockcroft-Gault (Clearance de Creatinina, ABW/IBW/AjBW) | CalcFisio',
      description: 'Estimá la depuración de creatinina por Cockcroft-Gault comparando peso real, peso ideal (Devine) y peso ajustado en obesidad.',
      breadcrumb: 'Cockcroft-Gault',
      h1: 'Clearance de Creatinina (Cockcroft-Gault)',
      lead: 'Calculá el clearance estimado en mL/min comparando automáticamente peso real, peso ideal de Devine y peso ajustado (AjBW).',
      body: cgBody(false),
      didactic: `
        <h2>Ecuación y elección del peso</h2>
        <p><code>ClCr = [(140 − edad) × Peso (kg)] / (72 × Cr sérica [mg/dL]) × (0,85 si mujer)</code></p>
        <ul>
          <li><strong>Peso real &lt; peso ideal:</strong> usar peso real (ABW).</li>
          <li><strong>Peso real &gt; 120% del ideal:</strong> usar peso ajustado (<code>AjBW = IBW + 0,4 × (ABW − IBW)</code>).</li>
        </ul>
      `,
      disclaimer: 'Herramienta educativa. Muchas guías farmacológicas clásicas usan Cockcroft-Gault; confirmar siempre en ficha técnica del fármaco.'
    },
    en: {
      title: 'Cockcroft-Gault Creatinine Clearance Calculator (ABW/IBW/AjBW) | CalcFisio',
      description: 'Calculate Cockcroft-Gault CrCl comparing actual body weight, Devine ideal body weight, and adjusted body weight.',
      breadcrumb: 'Cockcroft-Gault CrCl',
      h1: 'Cockcroft-Gault Creatinine Clearance',
      lead: 'Estimate creatinine clearance (mL/min) while automatically comparing actual, Devine ideal, and adjusted body weights.',
      body: cgBody(true),
      didactic: `
        <h2>Equation &amp; weight selection</h2>
        <p><code>CrCl = [(140 − age) × Weight (kg)] / (72 × Scr [mg/dL]) × (0.85 if female)</code></p>
        <ul>
          <li><strong>ABW &lt; IBW:</strong> use actual body weight.</li>
          <li><strong>ABW &gt; 120% IBW:</strong> use adjusted body weight (<code>AjBW = IBW + 0.4 × (ABW − IBW)</code>).</li>
        </ul>
      `,
      disclaimer: 'Educational tool. Always verify drug-specific renal dosing references and ensure steady-state creatinine.'
    }
  },
  {
    activeKey: 'clin', anchorEs: 'clinica', anchorEn: 'internal-medicine',
    specialtyEs: 'Clínica Médica', specialtyEn: 'Internal Medicine',
    slugEs: 'excrecion-fraccional-sodio-fena', slugEn: 'fena-feurea',
    scripts: ['/assets/js/clinica-medica.js'],
    es: {
      title: 'Calculadora FENa y FEUrea (Injuria Renal Aguda) | CalcFisio',
      description: 'Calculá la Excreción Fraccional de Sodio (FENa) y de Urea (FEUrea) para orientar causas prerrenales vs NTA en injuria renal aguda.',
      breadcrumb: 'FENa y FEUrea',
      h1: 'FENa y FEUrea',
      lead: 'Diferenciá orientación prerrenal vs daño tubular intrínseco (NTA) en injuria renal aguda, incluyendo FEUrea para pacientes con diuréticos.',
      body: fenaBody(false),
      didactic: `
        <h2>Fórmulas</h2>
        <p><code>FENa (%) = [(NaU × CrP) / (NaP × CrU)] × 100</code> · <code>FEUrea (%) = [(UreaU × CrP) / (UreaP × CrU)] × 100</code></p>
        <p><strong>Cortes orientativos:</strong> FENa &lt; 1% sugiere causa prerrenal; &gt; 2% NTA (o diuréticos). En pacientes que reciben furosemida o tiazidas, <strong>FEUrea ≤ 35%</strong> conserva mayor especificidad prerrenal.</p>
      `,
      disclaimer: 'Herramienta educativa. Interpretar siempre junto con sedimento urinario, historia clínica y balance hídrico.'
    },
    en: {
      title: 'FENa & FEUrea Calculator (Acute Kidney Injury) | CalcFisio',
      description: 'Calculate Fractional Excretion of Sodium (FENa) and Urea (FEUrea) to help differentiate prerenal AKI from ATN, including patients on diuretics.',
      breadcrumb: 'FENa & FEUrea',
      h1: 'FENa & FEUrea Calculator',
      lead: 'Help distinguish prerenal azotemia from intrinsic ATN, with optional FEUrea for patients taking diuretics.',
      body: fenaBody(true),
      didactic: `
        <h2>Formulas</h2>
        <p><code>FENa (%) = [(UNa × PCr) / (PNa × UCr)] × 100</code> · <code>FEUrea (%) = [(UUrea × PCr) / (PUrea × UCr)] × 100</code></p>
        <p>FENa &lt; 1% favors prerenal AKI; &gt; 2% favors ATN or diuretic use. <strong>FEUrea ≤ 35%</strong> remains useful when loop or thiazide diuretics confound FENa.</p>
      `,
      disclaimer: 'Educational tool. Always correlate with urine microscopy, volume status, and full clinical evaluation.'
    }
  },
  {
    activeKey: 'clin', anchorEs: 'clinica', anchorEn: 'internal-medicine',
    specialtyEs: 'Clínica Médica', specialtyEn: 'Internal Medicine',
    slugEs: 'intervalo-qtc', slugEn: 'corrected-qt-qtc',
    scripts: ['/assets/js/clinica-medica.js'],
    es: {
      title: 'Calculadora de QTc (Bazett, Fridericia, Framingham y Hodges) | CalcFisio',
      description: 'Calculá el intervalo QT corregido (QTc) a partir de FC o RR comparando Bazett, Fridericia, Framingham y Hodges con alerta de taquicardia.',
      breadcrumb: 'Intervalo QTc',
      h1: 'Intervalo QT Corregido (QTc)',
      lead: 'Corregí el intervalo QT por frecuencia cardíaca o RR comparando 4 fórmulas clásicas (Bazett, Fridericia, Framingham y Hodges).',
      body: qtcBody(false),
      didactic: `
        <h2>Por qué comparar varias fórmulas</h2>
        <p>La fórmula de <strong>Bazett</strong> (<code>QT / √RR</code>) es la más conocida, pero sobrecorrige el QT en taquicardia (&gt; 100 lpm) y lo subcorrige en bradicardia (&lt; 60 lpm). En frecuencias extremas se recomienda priorizar <strong>Fridericia</strong> (<code>QT / ∛RR</code>), <strong>Framingham</strong> o <strong>Hodges</strong>.</p>
      `,
      disclaimer: 'Herramienta educativa. En bloqueos de rama o ritmos irregulares (FA) el QTc requiere medición e interpretación especializada del ECG.'
    },
    en: {
      title: 'Corrected QT (QTc) Calculator — Bazett, Fridericia, Framingham & Hodges | CalcFisio',
      description: 'Compute QTc from heart rate or RR interval comparing Bazett, Fridericia, Framingham, and Hodges with automatic extreme-rate guidance.',
      breadcrumb: 'QTc Interval',
      h1: 'Corrected QT Interval (QTc)',
      lead: 'Adjust measured QT for heart rate or RR interval across 4 standard formulas (Bazett, Fridericia, Framingham, Hodges).',
      body: qtcBody(true),
      didactic: `
        <h2>Why compare formulas</h2>
        <p><strong>Bazett</strong> (<code>QT / √RR</code>) overcorrects during tachycardia (&gt; 100 bpm) and undercorrects during bradycardia (&lt; 60 bpm). At extreme rates, <strong>Fridericia</strong> (<code>QT / ∛RR</code>), <strong>Framingham</strong>, or <strong>Hodges</strong> are generally preferred.</p>
      `,
      disclaimer: 'Educational tool. Wide QRS complexes, bundle branch blocks, and atrial fibrillation require dedicated ECG review.'
    }
  },
  {
    activeKey: 'clin', anchorEs: 'clinica', anchorEn: 'internal-medicine',
    specialtyEs: 'Clínica Médica', specialtyEn: 'Internal Medicine',
    slugEs: 'gasto-cardiaco', slugEn: 'cardiac-output-index',
    scripts: ['/assets/js/clinica-medica.js'],
    es: {
      title: 'Calculadora de Gasto Cardíaco, Índice Cardíaco y RVS | CalcFisio',
      description: 'Calculá gasto cardíaco (VS × FC), índice cardíaco (Mosteller) y resistencia vascular sistémica (RVS) a partir de PAM y PVC.',
      breadcrumb: 'Gasto e Índice Cardíaco',
      h1: 'Gasto e Índice Cardíaco',
      lead: 'Relacioná volumen sistólico y frecuencia cardíaca con superficie corporal (Mosteller) y resistencia vascular sistémica (RVS).',
      body: coBody(false),
      didactic: `
        <h2>Fórmulas hemodinámicas</h2>
        <p><code>GC (L/min) = (VS [mL] × FC [lpm]) / 1000</code> · <code>IC = GC / SC</code> (Mosteller) · <code>RVS = 80 × (PAM − PVC) / GC</code></p>
        <p>Rangos de referencia típicos en reposo: GC 4–8 L/min, IC 2,5–4,0 L/min/m² y RVS 800–1200 dyn·s·cm⁻⁵.</p>
      `,
      disclaimer: 'Herramienta educativa. Integrar siempre con perfusión periférica, lactato, ecocardiografía y estado clínico.'
    },
    en: {
      title: 'Cardiac Output, Cardiac Index & SVR Calculator | CalcFisio',
      description: 'Calculate cardiac output (SV × HR), cardiac index (Mosteller BSA), and systemic vascular resistance (SVR) from MAP and CVP.',
      breadcrumb: 'Cardiac Output & Index',
      h1: 'Cardiac Output & Index',
      lead: 'Link stroke volume and heart rate to Mosteller BSA-indexed cardiac index and optional systemic vascular resistance (SVR).',
      body: coBody(true),
      didactic: `
        <h2>Hemodynamic formulas</h2>
        <p><code>CO (L/min) = (SV [mL] × HR [bpm]) / 1000</code> · <code>CI = CO / BSA</code> (Mosteller) · <code>SVR = 80 × (MAP − CVP) / CO</code></p>
        <p>Typical resting ranges: CO 4–8 L/min, CI 2.5–4.0 L/min/m², SVR 800–1200 dyn·s·cm⁻⁵.</p>
      `,
      disclaimer: 'Educational tool. Always correlate with perfusion markers, echocardiography, and bedside assessment.'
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
