# CalcFisio

Aplicación web estática, rápida y bilingüe (**ES / EN**) de calculadoras médicas y de fisiología. Construida con **HTML, CSS y JavaScript puro** (cero dependencias en producción, cálculos 100% locales en el navegador), lista para desplegar en **Cloudflare Pages** bajo `https://calcfisio.com`.

## Catálogo actual (21 calculadoras activas + 8 páginas institucionales)

- **Oftalmología (8):** Agudeza visual (Snellen, Decimal, LogMAR, Jaeger y Décimas `x/10`), Transposición de cilindros y equivalente esférico, Distancia al vértice, PIO ajustada por paquimetría (CCT), Estadificación de glaucoma (Hodapp-Parrish-Anderson), Descenso de corticoides tópicos, Cuestionario de ojo seco (OSDI) y Prueba de Farnsworth D-15 con gráfico interactivo.
- **Pediatría (2):** Percentiles pediátricos OMS (0–19 años) con botones de un clic y curvas SVG, y Calculadora simplificada de dosis pediátrica por peso, edad o talla (rango mínimo/recomendado/máximo con topes de seguridad).
- **Medio Interno (4):** Osmolaridad plasmática total y efectiva, Anion Gap (+ Figge y Delta-Delta), Sodio corregido por glucemia (Katz y Hillier) y Déficit de agua libre.
- **Clínica Médica (7):** Presión arterial media (PAM), Gasto e índice cardíaco, Intervalo QTc corregido, Filtrado glomerular CKD-EPI 2021, Clearance de creatinina (Cockcroft-Gault), FENa / FEUrea y Dosis de hidroxicloroquina (AAO 2016).
- **Páginas legales y de confianza (ES / EN):**
  - `/privacidad` ↔ `/en/privacy`
  - `/aviso-medico` ↔ `/en/medical-disclaimer`
  - `/acerca-de` ↔ `/en/about`
  - `/contacto` ↔ `/en/contact`

## Características principales

- **Privacidad por diseño:** ningún dato clínico o de paciente sale del navegador. Solo se guarda la preferencia visual de tema (`calcfisio-theme`) en `localStorage`.
- **Modo claro / oscuro** con script anti-FOUC y detección automática de `prefers-color-scheme`.
- **SEO bilingüe automatizado:** `scripts/generate-seo.mjs` escanea `public/` y genera `public/sitemap.xml` (52 URLs y 156 etiquetas `xhtml:link` `hreflang`) y `public/robots.txt` apuntando a `https://calcfisio.com`.
- **Espacios reservados para Google AdSense** en las páginas de catálogo y calculadoras (sin anuncios en páginas legales ni `404.html`).

## Estructura del proyecto

```text
calcfisio/
├── package.json
├── README.md
├── .gitignore
├── scripts/
│   ├── build-ophthalmology.mjs     # 7 calculadoras de oftalmología + hidroxicloroquina (ES/EN)
│   ├── build-specialty-pages.mjs   # Percentiles OMS y páginas de especialidad (ES/EN)
│   ├── build-expansion-pages.mjs   # Dosis pediátrica, medio interno y clínica médica (ES/EN)
│   ├── build-legal-pages.mjs       # Privacidad, Aviso Médico, Acerca de y Contacto (ES/EN)
│   ├── generate-seo.mjs            # Genera public/sitemap.xml y public/robots.txt
│   └── dev-server.mjs              # Servidor local con Pretty URLs (Cloudflare Pages)
└── public/
    ├── _headers
    ├── 404.html
    ├── index.html                  # Inicio ES
    ├── en/index.html               # Inicio EN
    ├── plantilla-calculadora.html  # Plantilla base (noindex)
    ├── privacidad.html / aviso-medico.html / acerca-de.html / contacto.html
    ├── en/privacy.html / medical-disclaimer.html / about.html / contact.html
    ├── calculadoras/               # Calculadoras ES
    ├── en/calculators/             # Calculadoras EN
    ├── calculadora-osmolaridad-plasmatica/
    ├── en/plasma-osmolarity-calculator/
    ├── sitemap.xml                 # Generado por npm run build
    ├── robots.txt                  # Generado por npm run build
    └── assets/
        ├── favicon.svg
        ├── css/styles.css
        └── js/
```

## Uso local

Requiere Node.js 18+ (no hace falta `npm install`):

```bash
# Regenerar todas las páginas HTML, sitemap.xml y robots.txt (por defecto https://calcfisio.com)
npm run build

# Sobrescribir el origen canónico si desplegás en otro dominio
SITE_URL=https://calcfisio.com npm run build

# Servidor local con Pretty URLs (http://127.0.0.1:8080/)
npm run dev
```

## Despliegue en Cloudflare Pages (`calcfisio.com`)

1. Registrá `calcfisio.com` en **Cloudflare Registrar** (renovación al costo + WHOIS privado gratis).
2. En **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, seleccioná `Refvell/calcfisio`:
   - **Framework preset:** `None`
   - **Build command:** `npm run build`
   - **Build output directory:** `public`
   - **Variable de entorno (opcional):** `SITE_URL=https://calcfisio.com`
3. En **Custom domains**, agregá `calcfisio.com` y `www.calcfisio.com`.

### Correo `contacto@calcfisio.com` gratis

En Cloudflare → tu dominio `calcfisio.com` → **Email → Email Routing**, creá la regla `contacto@calcfisio.com` reenviando a tu correo personal (no hace falta pagar casilla aparte).

## Cómo activar Google AdSense (después de lanzar)

1. Editá opcionalmente `scripts/build-legal-pages.mjs` en la sección *Responsabilidad editorial* (`/acerca-de` y `/en/about`) para agregar tu nombre, título y matrícula profesional (refuerza E-E-A-T en sitios médicos).
2. Registrá `https://calcfisio.com` en [Google Search Console](https://search.google.com/search-console) y enviá `https://calcfisio.com/sitemap.xml`.
3. Solicitá la alta en [Google AdSense](https://adsense.google.com):
   - Descomentá el `<script>` de `adsbygoogle.js` en `<head>` y los bloques `.ad-slot` que quieras habilitar, reemplazando `ca-pub-XXXXXXXXXXXXXXXX` por tu ID real.
   - Creá `public/ads.txt` con la línea que te entregue Google:
     `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`
   - Ejecutá `npm run build` y hacé `git push` para publicar automáticamente.
