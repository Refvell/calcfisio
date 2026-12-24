#!/usr/bin/env node
/**
 * CalcFisio — Generador de páginas legales y de confianza bilingües (ES / EN)
 *
 * Genera:
 *   - /privacidad            ↔ /en/privacy
 *   - /aviso-medico          ↔ /en/medical-disclaimer
 *   - /acerca-de             ↔ /en/about
 *   - /contacto              ↔ /en/contact
 *
 * Sin bloques de AdSense en páginas legales/institucionales (mejor UX y cumplimiento).
 *
 * Uso:
 *   node scripts/build-legal-pages.mjs
 *   SITE_URL=https://calcfisio.com node scripts/build-legal-pages.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const SITE_URL = (process.env.SITE_URL || 'https://calcfisio.com').replace(/\/+$/, '');
const CONTACT_EMAIL = 'contacto@calcfisio.com';

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildNavItems(lang) {
  const isEn = lang === 'en';
  const items = isEn
    ? [
        { href: '/en/#ophthalmology', label: 'Ophthalmology' },
        { href: '/en/#pediatrics', label: 'Pediatrics' },
        { href: '/en/#internal-milieu', label: 'Internal Milieu' },
        { href: '/en/#internal-medicine', label: 'Internal Medicine' }
      ]
    : [
        { href: '/#oftalmologia', label: 'Oftalmología' },
        { href: '/#pediatria', label: 'Pediatría' },
        { href: '/#medio-interno', label: 'Medio Interno' },
        { href: '/#clinica', label: 'Clínica Médica' }
      ];
  return items.map((i) => `<li><a href="${i.href}">${escapeHtml(i.label)}</a></li>`).join('\n            ');
}

function buildLangSwitch(lang, esHref, enHref) {
  const isEn = lang === 'en';
  return `<div class="lang-switch" role="group" aria-label="${isEn ? 'Language' : 'Idioma'}">
          <a href="${esHref}" class="lang-switch__item" hreflang="es" lang="es"${!isEn ? ' aria-current="true"' : ''}>ES</a>
          <a href="${enHref}" class="lang-switch__item" hreflang="en" lang="en"${isEn ? ' aria-current="true"' : ''}>EN</a>
        </div>`;
}

function buildFooter(lang) {
  const isEn = lang === 'en';
  if (isEn) {
    return `  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div>
        <div class="site-footer__brand">CalcFisio</div>
        <p class="site-footer__note">
          Educational calculators for ophthalmology, pediatrics, internal milieu, and internal medicine. They do not replace clinical judgment.
        </p>
      </div>
      <div class="site-footer__right">
        <nav class="site-footer__links" aria-label="Specialties">
          <a href="/en/#ophthalmology">Ophthalmology</a>
          <a href="/en/#pediatrics">Pediatrics</a>
          <a href="/en/#internal-milieu">Internal Milieu</a>
          <a href="/en/#internal-medicine">Internal Medicine</a>
        </nav>
        <nav class="site-footer__links site-footer__legal" aria-label="Legal and contact">
          <a href="/en/about">About</a>
          <a href="/en/medical-disclaimer">Medical Disclaimer</a>
          <a href="/en/privacy">Privacy Policy</a>
          <a href="/en/contact">Contact</a>
        </nav>
      </div>
    </div>
  </footer>`;
  }
  return `  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div>
        <div class="site-footer__brand">CalcFisio</div>
        <p class="site-footer__note">
          Calculadoras educativas de oftalmología, pediatría, medio interno y clínica médica. No reemplazan el criterio profesional.
        </p>
      </div>
      <div class="site-footer__right">
        <nav class="site-footer__links" aria-label="Especialidades">
          <a href="/#oftalmologia">Oftalmología</a>
          <a href="/#pediatria">Pediatría</a>
          <a href="/#medio-interno">Medio Interno</a>
          <a href="/#clinica">Clínica Médica</a>
        </nav>
        <nav class="site-footer__links site-footer__legal" aria-label="Información legal y contacto">
          <a href="/acerca-de">Acerca de</a>
          <a href="/aviso-medico">Aviso Médico</a>
          <a href="/privacidad">Privacidad</a>
          <a href="/contacto">Contacto</a>
        </nav>
      </div>
    </div>
  </footer>`;
}

function renderLegalPage(cfg, lang) {
  const isEn = lang === 'en';
  const loc = cfg[lang];
  const esCanonical = `${SITE_URL}/${cfg.slugEs}`;
  const enCanonical = `${SITE_URL}/en/${cfg.slugEn}`;
  const selfCanonical = isEn ? enCanonical : esCanonical;
  const esHref = `/${cfg.slugEs}`;
  const enHref = `/en/${cfg.slugEn}`;
  const homeHref = isEn ? '/en/' : '/';

  const schemaJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': cfg.schemaType || 'WebPage',
    name: loc.h1,
    description: loc.description,
    url: selfCanonical,
    inLanguage: lang,
    dateModified: '2026-12-24',
    isPartOf: {
      '@type': 'WebSite',
      name: 'CalcFisio',
      url: isEn ? `${SITE_URL}/en/` : `${SITE_URL}/`
    }
  }, null, 2);

  const extraScripts = loc.extraScripts || '';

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
            ${buildNavItems(lang)}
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
      <span aria-current="page">${escapeHtml(loc.breadcrumb)}</span>
    </nav>

    <header class="page-header">
      <h1 class="page-header__title">${escapeHtml(loc.h1)}</h1>
      <p class="page-header__lead">${escapeHtml(loc.lead)}</p>
    </header>

    <article class="legal-article">
      <div class="legal-meta">
        <span class="legal-badge">${escapeHtml(loc.badge)}</span>
        <span>${escapeHtml(loc.updated)}</span>
      </div>
      <div class="legal-sheet">
        ${loc.body}
      </div>
    </article>
  </main>

${buildFooter(lang)}

  <script src="/assets/js/theme.js" defer></script>
${extraScripts}
</body>
</html>
`;
}

const PAGES = [
  {
    slugEs: 'privacidad',
    slugEn: 'privacy',
    schemaType: 'WebPage',
    es: {
      title: 'Política de Privacidad — CalcFisio',
      description: 'Cómo protege CalcFisio tu privacidad: cálculos 100% locales en tu navegador sin enviar datos de pacientes, uso de localStorage y política de cookies de Google AdSense.',
      breadcrumb: 'Política de Privacidad',
      h1: 'Política de Privacidad',
      lead: 'Tus cálculos clínicos ocurren exclusivamente en tu navegador. No recopilamos ni almacenamos datos de pacientes.',
      badge: 'Privacidad por diseño',
      updated: 'Última actualización: diciembre de 2026',
      body: `
        <div class="legal-callout">
          <span class="legal-callout__title">Resumen claro</span>
          <p>CalcFisio es una aplicación web estática sin cuentas de usuario ni base de datos. <strong>Ningún valor médico, peso, edad, fórmula de laboratorio o dato de paciente</strong> que ingresás en las calculadoras se envía a nuestros servidores ni a terceros.</p>
        </div>

        <h2>1. Procesamiento 100% local en el navegador</h2>
        <p>Todas las operaciones matemáticas, conversiones, gráficos SVG (como los percentiles pediátricos OMS o el diagrama Farnsworth D-15) y esquemas de tratamiento se ejecutan íntegramente mediante JavaScript local en tu dispositivo. Al cerrar o recargar la página, esos valores se descartan.</p>

        <h2>2. Almacenamiento local (<code>localStorage</code>)</h2>
        <p>Utilizamos únicamente una clave técnica en el almacenamiento local del navegador:</p>
        <ul>
          <li><code>calcfisio-theme</code>: recuerda si preferís el modo claro u oscuro entre visitas. No contiene identificadores personales ni se comparte con terceros.</li>
        </ul>
        <p>Podés borrar este dato en cualquier momento desde la configuración de tu navegador.</p>

        <h2>3. Publicidad y cookies de terceros (Google AdSense)</h2>
        <p>Para mantener CalcFisio gratuito y sin registro, el sitio podrá mostrar anuncios gestionados por <strong>Google AdSense</strong> y proveedores de publicidad asociados.</p>
        <ul>
          <li>Los proveedores de terceros, incluido <strong>Google</strong>, pueden utilizar cookies o identificadores similares para mostrar anuncios basados en tus visitas previas a este sitio o a otros sitios web de Internet.</li>
          <li>El uso de cookies publicitarias permite a Google y a sus socios mostrar anuncios según tus intereses y medir la eficacia de las campañas.</li>
          <li>Podés inhabilitar la publicidad personalizada visitando la <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Configuración de anuncios de Google</a>.</li>
          <li>También podés gestionar las cookies de publicidad de otros proveedores participantes a través de <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">aboutads.info/choices</a>.</li>
          <li>Podés bloquear o eliminar cookies en cualquier momento desde las preferencias de tu navegador.</li>
        </ul>

        <h2>4. Registros técnicos e infraestructura</h2>
        <p>CalcFisio se aloja sobre la red de distribución de contenidos de <strong>Cloudflare</strong>. Como es habitual en cualquier sitio web, la infraestructura de red puede procesar de forma técnica y transitoria metadatos estándar de conexión (por ejemplo, dirección IP truncada o tipo de navegador) estrictamente para entregar las páginas con seguridad HTTPS y mitigar abuso o ataques automatizados.</p>

        <h2>5. Enlaces a sitios externos</h2>
        <p>Nuestras páginas incluyen referencias bibliográficas y enlaces informativos a sitios externos (por ejemplo, OMS, Google o guías clínicas). No controlamos las prácticas de privacidad ni el contenido de esos terceros y te recomendamos revisar sus propias políticas.</p>

        <h2>6. Derechos y normativa aplicable</h2>
        <p>Respetamos los principios de minimización y transparencia contemplados en la <strong>Ley 25.326 de Protección de Datos Personales</strong> (Argentina), así como los estándares del <strong>RGPD (UE)</strong> y la <strong>CCPA (California)</strong>. Como no almacenamos bases de datos personales de visitantes ni de pacientes, no cedemos ni vendemos información personal a terceros.</p>
        <p>Si el sitio llegara a activar herramientas analíticas o formularios con envío de datos en el futuro, esta política se actualizará antes de su implementación.</p>

        <h2>7. Contacto sobre privacidad</h2>
        <p>Para consultas sobre esta Política de Privacidad o el manejo de datos, escribinos a <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> o visitá la página de <a href="/contacto">Contacto</a>.</p>
      `
    },
    en: {
      title: 'Privacy Policy — CalcFisio',
      description: 'How CalcFisio protects your privacy: 100% client-side calculations with no patient data transmitted or stored, minimal localStorage, and Google AdSense cookie disclosures.',
      breadcrumb: 'Privacy Policy',
      h1: 'Privacy Policy',
      lead: 'All clinical calculations run exclusively in your browser. We do not collect, transmit, or store patient data.',
      badge: 'Privacy by design',
      updated: 'Last updated: December 2026',
      body: `
        <div class="legal-callout">
          <span class="legal-callout__title">Plain-language summary</span>
          <p>CalcFisio is a static web application with no user accounts and no database. <strong>No lab value, weight, age, refraction, or patient information</strong> you enter into any calculator is ever sent to our servers or shared with third parties.</p>
        </div>

        <h2>1. 100% Client-Side Processing</h2>
        <p>Every formula, unit conversion, SVG chart (such as WHO pediatric growth curves and the Farnsworth D-15 plot), and schedule generator runs locally in JavaScript on your device. Closing or refreshing the page clears those inputs.</p>

        <h2>2. Local Browser Storage (<code>localStorage</code>)</h2>
        <p>CalcFisio stores only a single functional preference key in your browser:</p>
        <ul>
          <li><code>calcfisio-theme</code>: remembers whether you prefer light or dark mode. It contains no personal identifiers and is never transmitted.</li>
        </ul>
        <p>You can clear this preference at any time through your browser settings.</p>

        <h2>3. Advertising &amp; Third-Party Cookies (Google AdSense)</h2>
        <p>To keep CalcFisio free and open without registration, the site may display advertisements served by <strong>Google AdSense</strong> and authorized advertising partners.</p>
        <ul>
          <li>Third-party vendors, including <strong>Google</strong>, may use cookies or similar technologies to serve ads based on a user’s prior visits to this website or other websites.</li>
          <li>Advertising cookies enable Google and its partners to serve ads to users based on their visits and to measure ad performance.</li>
          <li>You may opt out of personalized advertising by visiting <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Google Ads Settings</a>.</li>
          <li>You can also opt out of participating third-party advertising cookies at <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">aboutads.info/choices</a>.</li>
          <li>You can block or delete cookies directly in your browser preferences at any time.</li>
        </ul>

        <h2>4. Infrastructure &amp; Security Logs</h2>
        <p>CalcFisio is delivered through <strong>Cloudflare</strong>’s static hosting and CDN network. Standard connection metadata (such as IP address or browser agent) may be processed transiently at the network edge strictly to deliver HTTPS pages reliably and protect against automated abuse.</p>

        <h2>5. External Links</h2>
        <p>Our reference sections link to external resources (such as WHO, academic guidelines, or Google help pages). We do not control the content or privacy practices of external sites.</p>

        <h2>6. Applicable Privacy Principles</h2>
        <p>CalcFisio follows data-minimization and transparency principles aligned with Argentina’s <strong>Personal Data Protection Law No. 25,326</strong>, the EU <strong>GDPR</strong>, and California’s <strong>CCPA</strong>. Because we do not maintain personal databases of visitors or patients, we do not sell or trade personal information.</p>

        <h2>7. Privacy Contact</h2>
        <p>If you have questions about this Privacy Policy, please email <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> or visit our <a href="/en/contact">Contact page</a>.</p>
      `
    }
  },
  {
    slugEs: 'aviso-medico',
    slugEn: 'medical-disclaimer',
    schemaType: 'WebPage',
    es: {
      title: 'Aviso Médico y Términos de Uso — CalcFisio',
      description: 'Descargo de responsabilidad médica y términos de uso de CalcFisio. Herramientas educativas y de referencia clínica que no sustituyen el criterio profesional.',
      breadcrumb: 'Aviso Médico',
      h1: 'Aviso Médico y Términos de Uso',
      lead: 'CalcFisio ofrece herramientas educativas y de apoyo académico. Ningún resultado sustituye el juicio clínico ni la consulta médica.',
      badge: 'Uso educativo y de referencia',
      updated: 'Última actualización: diciembre de 2026',
      body: `
        <div class="legal-callout legal-callout--warn">
          <span class="legal-callout__title">Aviso importante para pacientes y profesionales</span>
          <p>El contenido y las calculadoras de <strong>CalcFisio</strong> tienen fines exclusivamente <strong>educativos, académicos y de referencia rápida</strong>. No constituyen asesoramiento médico, diagnóstico clínico, prescripción ni indicación terapéutica personalizada.</p>
        </div>

        <h2>1. No reemplaza el criterio profesional</h2>
        <p>Las decisiones clínicas deben tomarse siempre por un profesional de la salud matriculado, considerando la historia clínica completa, el examen físico, las comorbilidades y las guías locales vigentes. Si sos paciente y tenés síntomas o dudas sobre un tratamiento, consultá a tu médico o al servicio de emergencias de tu zona.</p>

        <h2>2. Verificación independiente obligatoria</h2>
        <p>Antes de aplicar cualquier resultado en un entorno asistencial, verificá los datos de entrada, las unidades y la vigencia del criterio utilizado contra bibliografía oficial y prospectos locales. Esto es especialmente crítico en:</p>
        <ul>
          <li><strong>Dosis pediátricas:</strong> confirmar siempre peso real del paciente, concentración exacta del frasco comercial, intervalo, duración, alergias, función renal/hepática y topes máximos de adulto. Los pesos estimados por edad o talla (P50 OMS) son únicamente orientativos.</li>
          <li><strong>Función renal y medio interno:</strong> validar cuándo aplicar CKD-EPI 2021 frente a Cockcroft-Gault (ajuste de fármacos), contexto ácido-base y valores de referencia de cada laboratorio.</li>
          <li><strong>Farmacología y riesgo retiniano (hidroxicloroquina):</strong> contrastar la dosis diaria, los factores de riesgo (insuficiencia renal, tamoxifeno, maculopatía) y el esquema de tamizaje con guías reumatológicas y oftalmológicas actualizadas.</li>
          <li><strong>Oftalmología clínica y óptica:</strong> las correcciones de PIO por paquimetría, la estadificación de glaucoma, la distancia al vértice, las conversiones de agudeza visual y los esquemas de descenso de corticoides no sustituyen la evaluación biomicroscópica ni la refracción clínica.</li>
        </ul>

        <h2>3. Exactitud y actualizaciones</h2>
        <p>Realizamos esfuerzos razonables para implementar fórmulas publicadas y contrastadas con referencias científicas reconocidas. Sin embargo, el conocimiento médico evoluciona continuamente y no garantizamos que el sitio esté libre de errores tipográficos, diferencias de redondeo o desactualizaciones frente a guías recientes.</p>

        <h2>4. Limitación de responsabilidad</h2>
        <p>El uso de CalcFisio es bajo la exclusiva responsabilidad del usuario. En la máxima medida permitida por la ley aplicable, los creadores, editores y colaboradores de CalcFisio no asumen responsabilidad por daños directos, indirectos o consecuentes derivados del uso, interpretación errónea o imposibilidad de acceso a las herramientas.</p>

        <h2>5. Propiedad intelectual y uso permitido</h2>
        <p>Podés utilizar libremente las calculadoras para estudio, docencia o consulta de referencia, e imprimir o copiar resultados generados localmente (como esquemas de descenso de corticoides). No está permitido redistribuir el código ni presentar las herramientas como producto propio sin atribución y autorización previa.</p>

        <h2>6. Reporte de errores y contacto</h2>
        <p>Si detectás una inconsistencia matemática, un error de unidades o una referencia que convenga actualizar, avisanos a través de <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> o en la sección de <a href="/contacto">Contacto</a>.</p>
      `
    },
    en: {
      title: 'Medical Disclaimer & Terms of Use — CalcFisio',
      description: 'Medical disclaimer and terms of use for CalcFisio. Educational and clinical-reference calculators that do not replace licensed clinical judgment.',
      breadcrumb: 'Medical Disclaimer',
      h1: 'Medical Disclaimer & Terms of Use',
      lead: 'CalcFisio provides educational and academic reference tools. No calculation replaces licensed clinical judgment or medical care.',
      badge: 'Educational reference only',
      updated: 'Last updated: December 2026',
      body: `
        <div class="legal-callout legal-callout--warn">
          <span class="legal-callout__title">Important notice for clinicians and patients</span>
          <p>All content and calculators on <strong>CalcFisio</strong> are provided solely for <strong>educational, academic, and quick-reference purposes</strong>. They do not constitute medical advice, diagnosis, prescription, or individualized treatment recommendations.</p>
        </div>

        <h2>1. Does Not Replace Clinical Judgment</h2>
        <p>Clinical decisions must always be made by a licensed healthcare professional evaluating the full patient history, physical exam, comorbidities, and current local guidelines. Patients seeking diagnosis or treatment advice should consult a qualified clinician or local emergency services.</p>

        <h2>2. Mandatory Independent Verification</h2>
        <p>Before applying any calculated output in patient care, independently verify inputs, units, and current clinical guidelines against authoritative references and local product labeling. Exercise particular caution with:</p>
        <ul>
          <li><strong>Pediatric dosing:</strong> always verify the child’s actual measured weight, exact suspension concentration on the bottle, interval, duration, allergies, organ function, and adult maximum caps. WHO P50 weight estimates from age or height are illustrative only.</li>
          <li><strong>Renal &amp; internal milieu formulas:</strong> confirm whether CKD-EPI 2021 (staging) or Cockcroft-Gault (drug dosing) is appropriate, and account for each laboratory’s reference ranges.</li>
          <li><strong>Hydroxychloroquine &amp; drug safety:</strong> cross-check daily mg/kg thresholds, risk factors (renal impairment, tamoxifen, macular disease), and screening intervals with current ophthalmology/rheumatology guidelines.</li>
          <li><strong>Ophthalmology &amp; optics:</strong> CCT-adjusted IOP formulas, glaucoma staging, vertex distance conversions, visual acuity equivalents, and steroid taper schedules do not replace clinical examination or subjective refraction.</li>
        </ul>

        <h2>3. Accuracy &amp; Updates</h2>
        <p>We take care to implement widely published, peer-reviewed clinical formulas. Nevertheless, medical standards evolve continuously, and we make no warranty that every page is completely free of typographical, rounding, or outdated-guideline issues.</p>

        <h2>4. Limitation of Liability</h2>
        <p>Use of CalcFisio is at your sole risk. To the fullest extent permitted by applicable law, CalcFisio’s creators and contributors shall not be liable for any direct, indirect, incidental, or consequential damages resulting from the use, misinterpretation, or unavailability of these tools.</p>

        <h2>5. Intellectual Property &amp; Acceptable Use</h2>
        <p>You may freely use CalcFisio for study, teaching, and reference, and print or copy locally generated schedules. Republishing the site or presenting its tools as your own product without attribution and permission is not permitted.</p>

        <h2>6. Corrections &amp; Contact</h2>
        <p>If you spot a formula discrepancy, unit mismatch, or outdated citation, please report it via <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> or our <a href="/en/contact">Contact page</a>.</p>
      `
    }
  },
  {
    slugEs: 'acerca-de',
    slugEn: 'about',
    schemaType: 'AboutPage',
    es: {
      title: 'Acerca de CalcFisio — Metodología y Fuentes Clínicas',
      description: 'Conocé qué es CalcFisio, las 4 especialidades cubiertas, nuestra metodología bilingüe sin rastreo y las fuentes científicas utilizadas.',
      breadcrumb: 'Acerca de',
      h1: 'Acerca de CalcFisio',
      lead: 'Calculadoras clínicas y de fisiología rápidas, claras y bilingües (ES/EN), construidas con foco en usabilidad médica y privacidad.',
      badge: 'Proyecto educativo independiente',
      updated: 'Última actualización: diciembre de 2026',
      body: `
        <h2>Nuestra misión</h2>
        <p><strong>CalcFisio</strong> nació para resolver un problema frecuente en el estudio y la práctica diaria: muchas calculadoras médicas online son lentas, confusas en el celular, están solo en inglés o piden registros innecesarios. Nuestro objetivo es ofrecer herramientas estáticas instantáneas, legibles en modo claro u oscuro, y disponibles en <strong>español e inglés</strong>.</p>

        <h2>Qué incluye el catálogo actual</h2>
        <p>Actualmente reunimos <strong>21 calculadoras activas</strong> organizadas por especialidad médica:</p>
        <div class="legal-grid">
          <div class="legal-card">
            <div class="legal-card__title">Oftalmología (8 herramientas)</div>
            <p>Agudeza visual (con décimas x/10), transposición de cilindros, distancia al vértice, PIO por paquimetría, estadificación de glaucoma (HPA), descenso de corticoides en formato local, OSDI y prueba Farnsworth D-15 con gráfico interactivo.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Pediatría (2 herramientas)</div>
            <p>Percentiles pediátricos OMS (0–19 años) con botones de un clic y curvas SVG interactivas, y calculadora simplificada de dosis pediátrica por peso, edad o talla con rango seguro.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Medio Interno (4 herramientas)</div>
            <p>Osmolaridad plasmática total y efectiva, Anion Gap con corrección de Figge y Delta-Delta, Sodio corregido por glucemia (Katz y Hillier) y Déficit de agua libre.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Clínica Médica (7 herramientas)</div>
            <p>Presión arterial media (PAM), Gasto e índice cardíaco, QTc corregido, Filtrado glomerular CKD-EPI 2021, Clearance de creatinina Cockcroft-Gault, FENa / FEUrea y Dosis de Hidroxicloroquina (AAO 2016).</p>
          </div>
        </div>

        <h2>Metodología y fuentes de referencia</h2>
        <p>Cada herramienta documenta la fórmula utilizada, los rangos de referencia y notas didácticas para facilitar la comprensión y el control manual de los resultados. Entre las referencias principales se incluyen:</p>
        <ul>
          <li><strong>OMS / WHO:</strong> tablas LMS Child Growth Standards (2006) y Growth Reference 5–19 años (2007).</li>
          <li><strong>Nefrología:</strong> CKD-EPI 2021 libre de raza (Inker et al., <em>NEJM</em>) y Cockcroft-Gault (1976).</li>
          <li><strong>Oftalmología y Farmacología:</strong> guías AAO 2016 para hidroxicloroquina (Melles y Marmor), Hodapp-Parrish-Anderson para glaucoma, cuestionario OSDI, prueba Farnsworth D-15 y correcciones de PIO de Dresdner/Kohlhaas y Ehlers.</li>
          <li><strong>Medio interno y cardiología:</strong> fórmulas de Katz y Hillier, corrección de Figge, Bazett, Fridericia y Framingham.</li>
        </ul>

        <h2>Responsabilidad editorial</h2>
        <!-- TODO: Opcionalmente agregá tu nombre, título y matrícula profesional para reforzar E-E-A-T -->
        <p>CalcFisio es un proyecto independiente de educación médica y tecnología web desarrollado desde <strong>Argentina</strong>. Las fórmulas y textos se revisan periódicamente para priorizar claridad clínica en español latinoamericano e inglés.</p>
        <p>Valoramos profundamente la revisión por pares de la comunidad: si sos médico, residente, farmacéutico, optometrista o estudiante y encontraste una mejora o discrepancia, escribinos a través de <a href="/contacto">Contacto</a>.</p>

        <h2>Arquitectura rápida y privada</h2>
        <p>El sitio está construido con HTML, CSS y JavaScript puros sin librerías pesadas ni servidores intermedios: carga rápido incluso con conexiones móviles limitadas y mantiene todos los cálculos dentro de tu dispositivo. Podés leer más en nuestra <a href="/privacidad">Política de Privacidad</a>.</p>
      `
    },
    en: {
      title: 'About CalcFisio — Methodology & Clinical Sources',
      description: 'Learn about CalcFisio, its 4 bilingual medical specialties (21 calculators), privacy-first architecture, and core scientific references.',
      breadcrumb: 'About',
      h1: 'About CalcFisio',
      lead: 'Fast, clear, bilingual (ES/EN) physiology and clinical calculators built with usability and privacy first.',
      badge: 'Independent educational project',
      updated: 'Last updated: December 2026',
      body: `
        <h2>Our Mission</h2>
        <p><strong>CalcFisio</strong> was created to solve a practical everyday problem for clinicians and students: many online medical calculators are slow, cramped on mobile, single-language, or locked behind logins. Our goal is to deliver instant static tools that read clearly in light or dark mode, in both <strong>English and Spanish</strong>.</p>

        <h2>Current Catalog</h2>
        <p>CalcFisio currently includes <strong>21 live calculators</strong> organized across 4 medical specialties:</p>
        <div class="legal-grid">
          <div class="legal-card">
            <div class="legal-card__title">Ophthalmology (8 tools)</div>
            <p>Visual acuity converter (including tenths x/10), cylinder transposition, vertex distance, CCT-adjusted IOP, glaucoma staging (HPA), steroid taper schedule, OSDI dry eye questionnaire, and interactive Farnsworth D-15 plot.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Pediatrics (2 tools)</div>
            <p>WHO growth percentiles (0–19 years) with one-click steppers and interactive SVG curves, plus a simplified pediatric dosing calculator using weight, age, or height with safe min/recommended/max volumes.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Internal Milieu (4 tools)</div>
            <p>Total and effective plasma osmolality, Anion Gap with Figge correction &amp; Delta-Delta, Glucose-corrected sodium (Katz &amp; Hillier), and Free water deficit.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Internal Medicine (7 tools)</div>
            <p>Mean arterial pressure (MAP), Cardiac output &amp; index, Corrected QT (QTc), Race-free CKD-EPI 2021 eGFR, Cockcroft-Gault CrCl, FENa / FEUrea, and Hydroxychloroquine dosing (AAO 2016).</p>
          </div>
        </div>

        <h2>Methodology &amp; Core References</h2>
        <p>Every calculator explains its underlying equation, reference intervals, and practical interpretation notes so users can audit results manually. Core sources include:</p>
        <ul>
          <li><strong>WHO:</strong> Child Growth Standards LMS tables (2006) and Growth Reference 5–19 years (2007).</li>
          <li><strong>Nephrology:</strong> Race-free CKD-EPI 2021 (Inker et al., <em>NEJM</em>) and Cockcroft-Gault (1976).</li>
          <li><strong>Ophthalmology &amp; Pharmacology:</strong> AAO 2016 hydroxychloroquine recommendations (Melles &amp; Marmor), Hodapp-Parrish-Anderson glaucoma staging, OSDI questionnaire, Farnsworth D-15 test, and Dresdner/Kohlhaas &amp; Ehlers IOP adjustments.</li>
          <li><strong>Internal milieu &amp; cardiology:</strong> Katz &amp; Hillier sodium correction, Figge albumin adjustment, Bazett, Fridericia, and Framingham QTc formulas.</li>
        </ul>

        <h2>Editorial Responsibility</h2>
        <!-- TODO: Optionally add your name, degree, and medical license details here to strengthen E-E-A-T -->
        <p>CalcFisio is an independent medical-education and web-engineering project based in <strong>Argentina</strong>. Content and equations are periodically reviewed for clarity in both English and Latin American Spanish.</p>
        <p>We welcome peer feedback: if you are a clinician, resident, pharmacist, optometrist, or student and notice an improvement or discrepancy, please reach out via our <a href="/en/contact">Contact page</a>.</p>

        <h2>Fast &amp; Private Architecture</h2>
        <p>Built with plain HTML, CSS, and JavaScript without heavy frameworks or tracking backends, CalcFisio loads quickly on mobile networks and keeps all calculations strictly inside your browser. Read more in our <a href="/en/privacy">Privacy Policy</a>.</p>
      `
    }
  },
  {
    slugEs: 'contacto',
    slugEn: 'contact',
    schemaType: 'ContactPage',
    es: {
      title: 'Contacto — CalcFisio',
      description: 'Contactá al equipo de CalcFisio para reportar errores en fórmulas, sugerir nuevas calculadoras médicas o consultas de privacidad.',
      breadcrumb: 'Contacto',
      h1: 'Contacto',
      lead: '¿Encontraste un error en una fórmula, querés proponer una nueva calculadora o necesitás hacer una consulta legal?',
      badge: 'Soporte editorial y técnico',
      updated: 'Última actualización: diciembre de 2026',
      body: `
        <div class="legal-contact-box">
          <div>
            <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--text-secondary);margin-bottom:0.2rem;">Correo electrónico</div>
            <div class="legal-contact-box__email" id="contact-email">${CONTACT_EMAIL}</div>
          </div>
          <div class="legal-contact-box__actions">
            <a href="mailto:${CONTACT_EMAIL}?subject=Consulta%20CalcFisio" class="btn btn--primary">Escribir correo</a>
            <button type="button" id="copy-contact-email" class="btn btn--secondary"><span data-copy-label>Copiar correo</span></button>
          </div>
        </div>

        <div class="legal-grid">
          <div class="legal-card">
            <div class="legal-card__title">Reporte de errores o fórmulas</div>
            <p>Indicanos la URL de la calculadora, los valores ingresados, el resultado obtenido y la referencia bibliográfica sugerida para revisarlo rápido.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Sugerir nuevas herramientas</div>
            <p>Si usás una escala, score o conversor frecuente en guardia, consultorio o cursada, contanos qué especialidad es y qué fórmula te serviría.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Privacidad y aspectos legales</div>
            <p>Para consultas vinculadas a nuestra <a href="/privacidad">Política de Privacidad</a>, cookies publicitarias o derechos de uso.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Traducciones y localización</div>
            <p>Sugerencias para mejorar terminología clínica entre español rioplatense/latinoamericano e inglés.</p>
          </div>
        </div>

        <div class="legal-callout legal-callout--warn">
          <span class="legal-callout__title">No atendemos consultas médicas personales ni emergencias</span>
          <p>Por motivos legales y de seguridad, <strong>no respondemos preguntas sobre diagnósticos, síntomas o dosis para pacientes específicos</strong>. Ante una urgencia médica, comunicate con el servicio de emergencias local o consultá a un profesional de la salud matriculado.</p>
        </div>
      `,
      extraScripts: `  <script src="/assets/js/calc-utils.js" defer></script>
  <script>
    document.addEventListener('DOMContentLoaded', function () {
      var btn = document.getElementById('copy-contact-email');
      if (btn && window.CalcFisioUtils) {
        btn.addEventListener('click', function () {
          window.CalcFisioUtils.copyToClipboard('${CONTACT_EMAIL}', btn);
        });
      }
    });
  </script>`
    },
    en: {
      title: 'Contact — CalcFisio',
      description: 'Contact CalcFisio to report formula bugs, suggest new clinical calculators, or ask privacy and legal questions.',
      breadcrumb: 'Contact',
      h1: 'Contact',
      lead: 'Spotted a formula issue, want to suggest a new calculator, or have a privacy or legal question?',
      badge: 'Editorial & technical contact',
      updated: 'Last updated: December 2026',
      body: `
        <div class="legal-contact-box">
          <div>
            <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--text-secondary);margin-bottom:0.2rem;">Email</div>
            <div class="legal-contact-box__email" id="contact-email">${CONTACT_EMAIL}</div>
          </div>
          <div class="legal-contact-box__actions">
            <a href="mailto:${CONTACT_EMAIL}?subject=CalcFisio%20Inquiry" class="btn btn--primary">Send email</a>
            <button type="button" id="copy-contact-email" class="btn btn--secondary"><span data-copy-label>Copy email</span></button>
          </div>
        </div>

        <div class="legal-grid">
          <div class="legal-card">
            <div class="legal-card__title">Formula &amp; bug reports</div>
            <p>Please share the calculator URL, sample inputs, observed output, and the published reference supporting any correction.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Suggest a new tool</div>
            <p>Let us know which clinical score, specialty tool, or unit converter would be most useful in your clinic or coursework.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Privacy &amp; legal inquiries</div>
            <p>Questions about our <a href="/en/privacy">Privacy Policy</a>, advertising cookies, or licensing/usage terms.</p>
          </div>
          <div class="legal-card">
            <div class="legal-card__title">Bilingual terminology</div>
            <p>Feedback on clinical phrasing between English and Spanish versions of any calculator.</p>
          </div>
        </div>

        <div class="legal-callout legal-callout--warn">
          <span class="legal-callout__title">No personal medical consultations or emergencies</span>
          <p>For safety and legal reasons, <strong>we cannot answer questions about personal symptoms, diagnoses, or patient-specific dosing</strong>. If you have a medical emergency, contact local emergency services or a licensed healthcare professional.</p>
        </div>
      `,
      extraScripts: `  <script src="/assets/js/calc-utils.js" defer></script>
  <script>
    document.addEventListener('DOMContentLoaded', function () {
      var btn = document.getElementById('copy-contact-email');
      if (btn && window.CalcFisioUtils) {
        btn.addEventListener('click', function () {
          window.CalcFisioUtils.copyToClipboard('${CONTACT_EMAIL}', btn);
        });
      }
    });
  </script>`
    }
  }
];

async function main() {
  let count = 0;
  for (const cfg of PAGES) {
    const esOut = path.join(PUBLIC_DIR, `${cfg.slugEs}.html`);
    const enOut = path.join(PUBLIC_DIR, 'en', `${cfg.slugEn}.html`);
    await fs.mkdir(path.dirname(enOut), { recursive: true });
    await Promise.all([
      fs.writeFile(esOut, renderLegalPage(cfg, 'es'), 'utf8'),
      fs.writeFile(enOut, renderLegalPage(cfg, 'en'), 'utf8')
    ]);
    count += 2;
  }
  console.log(`Páginas legales generadas: ${count} archivos (4 ES + 4 EN).`);
}

main().catch((err) => {
  console.error('Error al generar páginas legales:', err);
  process.exit(1);
});
