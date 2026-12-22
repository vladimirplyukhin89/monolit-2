#!/usr/bin/env node

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const TITLE_MAX = 60;
const DESCRIPTION_MIN = 120;
const DESCRIPTION_MAX = 160;

/** @typedef {{ file: string, urlPath: string, html: string }} HtmlPage */

/**
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function collectHtmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  /** @type {string[]} */
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectHtmlFiles(fullPath)));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * @param {string} filePath
 * @returns {string}
 */
function fileToUrlPath(filePath) {
  const relative = path.relative(DIST_DIR, filePath).replaceAll('\\', '/');
  if (relative === 'index.html') {
    return '/';
  }
  if (relative.endsWith('/index.html')) {
    return `/${relative.slice(0, -'index.html'.length)}`;
  }
  return `/${relative}`;
}

/**
 * @param {string} html
 * @param {RegExp} pattern
 * @returns {string | null}
 */
function matchContent(html, pattern) {
  const match = html.match(pattern);
  return match?.[1]?.trim() ?? null;
}

/**
 * @param {string} html
 * @returns {string[]}
 */
function collectJsonLdBlocks(html) {
  return [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(
    (match) => match[1] ?? '',
  );
}

/**
 * @param {unknown} node
 * @param {Set<string>} types
 */
function collectTypes(node, types) {
  if (Array.isArray(node)) {
    node.forEach((item) => collectTypes(item, types));
    return;
  }

  if (!node || typeof node !== 'object') {
    return;
  }

  const record = /** @type {Record<string, unknown>} */ (node);
  const typeValue = record['@type'];
  if (typeof typeValue === 'string') {
    types.add(typeValue);
  } else if (Array.isArray(typeValue)) {
    typeValue.forEach((item) => {
      if (typeof item === 'string') types.add(item);
    });
  }

  if (record['@graph']) {
    collectTypes(record['@graph'], types);
  }
}

/**
 * @param {string} href
 * @returns {boolean}
 */
function isSkippableHref(href) {
  return (
    href.startsWith('http://') ||
    href.startsWith('https://') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('javascript:') ||
    href.startsWith('data:')
  );
}

/**
 * @param {string} href
 * @returns {boolean}
 */
function hasFileExtension(href) {
  const pathname = href.split('#')[0]?.split('?')[0] ?? href;
  return /\.[a-zA-Z0-9]+$/.test(pathname);
}

/**
 * @param {string} href
 * @returns {boolean}
 */
function isValidInternalHref(href) {
  if (href.startsWith('#')) {
    return true;
  }

  if (!href.startsWith('/')) {
    return false;
  }

  if (hasFileExtension(href)) {
    return true;
  }

  const hashIndex = href.indexOf('#');
  if (hashIndex >= 0) {
    return href.slice(0, hashIndex).endsWith('/');
  }

  return href.endsWith('/');
}

/**
 * @param {string} href
 * @returns {string}
 */
function hrefToDistCandidate(href) {
  const pathname = href.split('#')[0]?.split('?')[0] ?? href;
  if (pathname === '/') {
    return path.join(DIST_DIR, 'index.html');
  }
  if (hasFileExtension(pathname)) {
    return path.join(DIST_DIR, pathname.replace(/^\//, ''));
  }
  const clean = pathname.replace(/\/$/, '');
  return path.join(DIST_DIR, clean.replace(/^\//, ''), 'index.html');
}

/**
 * @param {string} filePath
 * @returns {Promise<boolean>}
 */
async function exists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(DIST_DIR))) {
    console.error('Папка dist/ не найдена. Сначала выполните npm run build.');
    process.exit(1);
  }

  const htmlFiles = (await collectHtmlFiles(DIST_DIR)).sort();
  /** @type {HtmlPage[]} */
  const pages = [];

  for (const file of htmlFiles) {
    pages.push({
      file,
      urlPath: fileToUrlPath(file),
      html: await readFile(file, 'utf8'),
    });
  }

  /** @type {string[]} */
  const errors = [];
  /** @type {Array<Record<string, string>>} */
  const rows = [];

  for (const page of pages) {
    const { html, urlPath } = page;
    /** @type {string[]} */
    const pageErrors = [];

    const title = matchContent(html, /<title>([^<]*)<\/title>/i) ?? '';
    const description =
      matchContent(html, /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i) ??
      matchContent(html, /<meta\s+content=["']([^"']*)["']\s+name=["']description["']/i) ??
      '';
    const h1Count = [...html.matchAll(/<h1\b/gi)].length;
    const canonical =
      matchContent(html, /<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i) ??
      matchContent(html, /<link\s+href=["']([^"']+)["']\s+rel=["']canonical["']/i) ??
      '';
    const ogTitle = matchContent(html, /<meta\s+property=["']og:title["']\s+content=["']([^"']*)["']/i);
    const ogDescription = matchContent(
      html,
      /<meta\s+property=["']og:description["']\s+content=["']([^"']*)["']/i,
    );
    const ogUrl = matchContent(html, /<meta\s+property=["']og:url["']\s+content=["']([^"']*)["']/i);
    const ogImage = matchContent(html, /<meta\s+property=["']og:image["']\s+content=["']([^"']*)["']/i);
    const twitterCard = matchContent(
      html,
      /<meta\s+name=["']twitter:card["']\s+content=["']([^"']*)["']/i,
    );

    if (!title) pageErrors.push('нет <title>');
    if (title.length > TITLE_MAX) {
      pageErrors.push(`title ${title.length} > ${TITLE_MAX}`);
    }
    if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) {
      pageErrors.push(`description ${description.length} вне ${DESCRIPTION_MIN}–${DESCRIPTION_MAX}`);
    }
    if (h1Count !== 1) {
      pageErrors.push(`h1: ${h1Count}, ожидался 1`);
    }
    if (!canonical) {
      pageErrors.push('нет canonical');
    } else {
      try {
        const canonicalUrl = new URL(canonical);
        if (!canonicalUrl.pathname.endsWith('/')) {
          pageErrors.push('canonical без закрывающего /');
        }
      } catch {
        pageErrors.push('canonical не абсолютный URL');
      }
    }

    if (!ogTitle || !ogDescription || !ogUrl || !ogImage) {
      pageErrors.push('неполный Open Graph');
    }
    if (twitterCard !== 'summary_large_image') {
      pageErrors.push('twitter:card должен быть summary_large_image');
    }

    const jsonLdBlocks = collectJsonLdBlocks(html);
    /** @type {Set<string>} */
    const types = new Set();
    if (jsonLdBlocks.length === 0) {
      pageErrors.push('нет JSON-LD');
    } else {
      jsonLdBlocks.forEach((block, index) => {
        try {
          collectTypes(JSON.parse(block), types);
        } catch {
          pageErrors.push(`JSON-LD #${index + 1} не парсится`);
        }
      });
    }

    const isHome = urlPath === '/';
    if (!isHome && !types.has('BreadcrumbList')) {
      pageErrors.push('на внутренней странице нет BreadcrumbList');
    }

    const hrefs = [...html.matchAll(/\shref=["']([^"']+)["']/gi)].map((match) => match[1] ?? '');
    for (const href of hrefs) {
      if (!href || isSkippableHref(href)) {
        continue;
      }
      if (!isValidInternalHref(href)) {
        pageErrors.push(`внутренний href без слэша: ${href}`);
      }
      if (href.startsWith('/') && !hasFileExtension(href)) {
        const candidate = hrefToDistCandidate(href);
        if (!(await exists(candidate))) {
          pageErrors.push(`битая внутренняя ссылка: ${href}`);
        }
      }
    }

    if (pageErrors.length > 0) {
      errors.push(`${urlPath}: ${pageErrors.join('; ')}`);
    }

    rows.push({
      url: urlPath,
      title: `${title} (${title.length})`,
      description: `${description} (${description.length})`,
      h1: String(h1Count),
      canonical: canonical || '—',
      og: ogTitle && ogDescription && ogUrl && ogImage && twitterCard === 'summary_large_image' ? 'ok' : 'fail',
      jsonLd: [...types].sort().join(', ') || '—',
      status: pageErrors.length === 0 ? 'OK' : 'FAIL',
    });
  }

  const columns = ['url', 'title', 'description', 'h1', 'canonical', 'og', 'jsonLd', 'status'];
  console.log(columns.join('\t'));
  for (const row of rows) {
    console.log(columns.map((column) => row[column]).join('\t'));
  }

  if (errors.length > 0) {
    console.error('\nSEO-проверка не пройдена:');
    errors.forEach((error) => console.error(`- ${error}`));
    process.exit(1);
  }

  console.log(`\nПроверено страниц: ${pages.length}. Все проверки пройдены.`);
}

await main();
