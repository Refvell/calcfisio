#!/usr/bin/env node
/**
 * CalcFisio — Generador automático de sitemap.xml (bilingüe con xhtml:link hreflang) y robots.txt
 *
 * Escanea recursivamente public/ buscando archivos .html, omite 404.html,
 * plantilla-calculadora.html y cualquier página con meta robots "noindex".
 * Lee las etiquetas <link rel="alternate" hreflang="..." href="..."> de cada página
 * para emitir sitemaps multilingües conformes a las directrices de Google Search Central.
 *
 * Uso:
 *   npm run build:seo
 *   SITE_URL=https://calcfisio.com npm run build:seo
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');

const EXCLUDED_FILES = new Set([
  '404.html',
  'plantilla-calculadora.html'
]);

const DEFAULT_ORIGIN = 'https://calcfisio.com';
const LEGACY_ORIGIN = 'https://calcfisio.pages.dev';
const rawSiteUrl = process.env.SITE_URL || DEFAULT_ORIGIN;
const SITE_URL = rawSiteUrl.replace(/\/+$/, '');

const LEGAL_ROUTES = new Set([
  '/privacidad',
  '/aviso-medico',
  '/acerca-de',
  '/contacto',
  '/en/privacy',
  '/en/medical-disclaimer',
  '/en/about',
  '/en/contact'
]);

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hasNoIndexMeta(html) {
  const metaRegex = /<meta\s+[^>]*name=["']robots["'][^>]*>/gi;
  let match;
  while ((match = metaRegex.exec(html)) !== null) {
    if (/content=["'][^"']*noindex[^"']*["']/i.test(match[0])) {
      return true;
    }
  }
  return false;
}

function extractAlternates(html) {
  const linkRegex = /<link\s+[^>]*rel=["']alternate["'][^>]*>/gi;
  const alternates = [];
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const tag = match[0];
    const hreflangMatch = /hreflang=["']([^"']+)["']/i.exec(tag);
    const hrefMatch = /href=["']([^"']+)["']/i.exec(tag);
    if (hreflangMatch && hrefMatch) {
      let href = hrefMatch[1].trim();
      if (href.startsWith(LEGACY_ORIGIN)) {
        href = SITE_URL + href.slice(LEGACY_ORIGIN.length);
      } else if (href.startsWith(DEFAULT_ORIGIN)) {
        href = SITE_URL + href.slice(DEFAULT_ORIGIN.length);
      } else if (href.startsWith('/')) {
        href = SITE_URL + href;
      }
      alternates.push({ hreflang: hreflangMatch[1].trim(), href });
    }
  }
  return alternates;
}

function toRoutePath(relativePath) {
  const posix = relativePath.split(path.sep).join('/');
  if (posix === 'index.html') return '/';
  if (posix.endsWith('/index.html')) {
    return '/' + posix.slice(0, -'index.html'.length);
  }
  return '/' + posix.replace(/\.html$/i, '');
}

async function collectHtmlFiles(dir, baseDir = dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'assets') continue;
      results.push(...(await collectHtmlFiles(fullPath, baseDir)));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      const rel = path.relative(baseDir, fullPath);
      if (EXCLUDED_FILES.has(path.basename(rel)) && path.dirname(rel) === '.') {
        continue;
      }
      results.push({ fullPath, rel });
    }
  }

  return results;
}

async function main() {
  const htmlFiles = await collectHtmlFiles(PUBLIC_DIR);
  const urls = [];

  for (const file of htmlFiles) {
    const [content, stat] = await Promise.all([
      fs.readFile(file.fullPath, 'utf8'),
      fs.stat(file.fullPath)
    ]);

    if (hasNoIndexMeta(content)) {
      continue;
    }

    const route = toRoutePath(file.rel);
    const isHome = route === '/' || route === '/en/';
    const isLegal = LEGAL_ROUTES.has(route);
    const lastmod = stat.mtime.toISOString().slice(0, 10);
    const alternates = extractAlternates(content);

    urls.push({
      route,
      loc: `${SITE_URL}${route}`,
      lastmod,
      changefreq: isHome ? 'weekly' : (isLegal ? 'yearly' : 'monthly'),
      priority: isHome ? '1.0' : (isLegal ? '0.5' : '0.9'),
      alternates
    });
  }

  urls.sort((a, b) => {
    if (a.route === '/') return -1;
    if (b.route === '/') return 1;
    if (a.route === '/en/') return -1;
    if (b.route === '/en/') return 1;
    const aEn = a.route.startsWith('/en/');
    const bEn = b.route.startsWith('/en/');
    if (aEn !== bEn) return aEn ? 1 : -1;
    return a.loc.localeCompare(b.loc, 'es');
  });

  const sitemapEntries = urls
    .map((u) => {
      const altXml = u.alternates
        .map((a) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}" />`)
        .join('\n');
      return `  <url>
    <loc>${escapeXml(u.loc)}</loc>${altXml ? '\n' + altXml : ''}
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
    })
    .join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries}
</urlset>
`;

  const robotsTxt = `User-agent: *
Allow: /
Disallow: /plantilla-calculadora.html

Sitemap: ${SITE_URL}/sitemap.xml
`;

  await Promise.all([
    fs.writeFile(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8'),
    fs.writeFile(path.join(PUBLIC_DIR, 'robots.txt'), robotsTxt, 'utf8')
  ]);

  console.log(`SEO generado para ${SITE_URL}`);
  console.log(`- public/sitemap.xml (${urls.length} URL${urls.length === 1 ? '' : 's'})`);
  const altTotal = urls.reduce((acc, u) => acc + u.alternates.length, 0);
  console.log(`  • ${altTotal} etiquetas <xhtml:link> hreflang`);
  console.log('- public/robots.txt');
}

main().catch((err) => {
  console.error('Error al generar archivos SEO:', err);
  process.exit(1);
});
