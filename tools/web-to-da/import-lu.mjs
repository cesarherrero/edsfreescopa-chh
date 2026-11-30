#!/usr/bin/env node
/* eslint-disable no-console, no-await-in-loop, no-restricted-syntax, import/no-unresolved,
   import/no-extraneous-dependencies, import/extensions */
/*
 * Imports bankinter.lu (es, pt, en) into Document Authoring documents of the Luxembourg site
 * (demo-content/lu), with the blocks ported from aem-cti-commons. Pages, metadata and URLs come
 * from lu-pages.json (site tree of AEM: same node names in every language, live slug as alias);
 * the body of each page from the live site, read by extract-lu.mjs. Images go to lu/imgs/ and
 * documents to lu/docs/ (shared by the three languages); the live slugs and /home become redirects.
 *
 * Usage:  npm i --no-save playwright
 *         node tools/web-to-da/import-lu.mjs [--only=/lu/es] [--no-assets]
 * Uses the Chrome installed on the machine (bankinter.lu rejects headless Chromium).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import extractPage from './extract-lu.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTENT = path.resolve(HERE, '../../demo-content');
const DA_PREFIX = 'https://content.da.live/jorgerzt/edsfrescopa';
const ORIGIN = 'https://www.bankinter.lu';
const LOCALES = { es: 'es-ES', pt: 'pt-PT', en: 'en-GB' };
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IMAGE = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
// files Edge Delivery serves from the content bus; the rest stay as links to the live site
const MEDIA = /\.(png|jpe?g|gif|webp|svg|avif|pdf)$/i;

const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const ONLY = option('only');
const NO_ASSETS = process.argv.includes('--no-assets');

const manifest = JSON.parse(fs.readFileSync(path.join(HERE, 'lu-pages.json'), 'utf8'));
const pages = Object.fromEntries(manifest.flatMap((page) => {
  const keys = [page.url.replace(/\/$/, '')];
  if (page.path.split('/').length === 4) keys.push(`${ORIGIN}/${page.path.split('/')[2]}`);
  return keys.map((key) => [key, page.path]);
}));

const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fileName = (pathname) => decodeURIComponent(pathname.split('/').pop())
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9.]+/g, '-')
  .replace(/^-|-(?=\.)/g, '');

function render(sections, metadata) {
  const blockHtml = ({ name, rows }) => (name
    ? `<div class="${name}">${rows.map((row) => `<div>${row.map((cell) => `<div>${cell}</div>`).join('')}</div>`).join('')}</div>`
    : rows[0][0]);
  const meta = `<div class="metadata">${Object.entries(metadata)
    .map(([k, v]) => `<div><div><p>${esc(k)}</p></div><div><p>${esc(v)}</p></div></div>`).join('')}</div>`;
  const body = sections.map((blocks, i) => `<div>${blocks.map(blockHtml).join('')}${i === sections.length - 1 ? meta : ''}</div>`);
  return `<body><header></header><main>${body.join('')}</main><footer></footer></body>\n`;
}

/** Same-origin fetch inside the live page: Cloudflare rejects requests made outside the browser. */
const fetchInPage = (tab, url) => tab.evaluate(async (u) => {
  const resp = await fetch(u);
  if (!resp.ok) return { status: resp.status };
  const bytes = new Uint8Array(await resp.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { status: resp.status, data: btoa(binary) };
}, url.replace('//bankinter.lu/', '//www.bankinter.lu/'));

/** Absolute URLs of bankinter.lu files in the document -> DA references (downloaded once). */
async function localiseAssets(doc, tab, downloaded) {
  const urls = [...new Set([...doc.matchAll(/(?:src|href)="(https?:\/\/(?:www\.)?bankinter\.lu\/[^"]+)"/g)]
    .map((m) => m[1].replace(/&amp;/g, '&')))]
    .filter((url) => /\.[a-z0-9]{2,5}$/i.test(new URL(url).pathname));
  urls.filter((url) => !MEDIA.test(new URL(url).pathname))
    .forEach((url) => console.warn(`  ! not a media file, kept as an external link: ${url}`));
  let result = doc;
  for (const url of urls.filter((u) => MEDIA.test(new URL(u).pathname))) {
    const { pathname } = new URL(url);
    const name = fileName(pathname);
    const image = IMAGE.test(name);
    const rel = image ? `/lu/imgs/${name}` : `/lu/docs/${name}`;
    if (!NO_ASSETS && !downloaded.has(rel)) {
      const resp = await fetchInPage(tab, url);
      if (resp.data) {
        fs.mkdirSync(path.dirname(path.join(CONTENT, rel)), { recursive: true });
        fs.writeFileSync(path.join(CONTENT, rel), Buffer.from(resp.data, 'base64'));
        downloaded.set(rel, true);
      } else {
        console.warn(`  ! ${resp.status} ${url} (kept as an external link)`);
        downloaded.set(rel, false);
      }
    }
    if (NO_ASSETS || downloaded.get(rel)) {
      const target = image ? `${DA_PREFIX}${rel}` : rel;
      result = result.split(`"${url.replace(/&/g, '&amp;')}"`).join(`"${target}"`)
        .split(`>${url.replace(/&/g, '&amp;')}<`).join(`>${target}<`);
    }
  }
  return result;
}

function writeRedirects() {
  const file = path.join(CONTENT, 'redirects.json');
  const sheet = JSON.parse(fs.readFileSync(file, 'utf8'));
  const own = manifest.flatMap((page) => page.aliases.map((alias) => ({
    Source: alias, Destination: page.path, Origin: 'bankinter.lu', Note: 'live slug (sling:alias in AEM)',
  })));
  const data = [...sheet.data.filter((row) => row.Origin !== 'bankinter.lu'), ...own];
  fs.writeFileSync(file, JSON.stringify({
    ...sheet, total: data.length, limit: data.length, data,
  }));
  return own.length;
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-blink-features=AutomationControlled'] });
const contexts = {};
const downloaded = new Map();
let warnings = 0;
for (const page of manifest.filter((p) => !ONLY || p.path.startsWith(ONLY))) {
  const language = page.path.split('/')[2];
  contexts[language] = contexts[language] || await browser.newContext({
    locale: LOCALES[language], userAgent: USER_AGENT, viewport: { width: 1440, height: 900 },
  });
  const tab = await contexts[language].newPage();
  let result;
  for (let attempt = 1; !result && attempt <= 3; attempt += 1) {
    try {
      await tab.goto(page.url, { waitUntil: 'load', timeout: 60000 });
      await tab.waitForTimeout(1000);
      result = await tab.evaluate(extractPage, { pages, origin: ORIGIN });
    } catch (e) {
      console.warn(`  retry ${attempt} ${page.url}: ${e.message.split('\n')[0]}`);
    }
  }
  if (!result) throw new Error(`Could not read ${page.url}`);
  const doc = await localiseAssets(render(result.sections, page.metadata), tab, downloaded);
  await tab.close();
  const file = path.join(CONTENT, page.path.endsWith('/') ? `${page.path}index.html` : `${page.path}.html`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, doc);
  warnings += result.warnings.length;
  console.log(`✔ ${page.path} (${result.sections.flat().length} blocks)${result.warnings.map((w) => `\n  ! ${w}`).join('')}`);
}
await browser.close();
console.log(`✔ ${writeRedirects()} redirects in demo-content/redirects.json`);
console.log(`✔ ${[...downloaded.values()].filter(Boolean).length} assets · ${warnings} warnings`);
