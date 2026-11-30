/*
 * Shared helpers of the blocks ported from aem-cti-commons (header, footer, breadcrumb...).
 * Site tree: AEM reads the Sites tree (children of a page, language roots, navigation titles); EDS
 * reads the query index of the site instead (tools/search-config/query.yaml), whose root comes from
 * the "site-root" metadata (e.g. /lu, set with the bulk metadata sheet).
 */
import { getMetadata, toClassName } from './aem.js';

const LANGUAGE = /^[a-z]{2}([_-][a-z]{2})?$/i;
const EDS_HOSTS = /\.(aem|hlx)\.(page|live)$/;

// apps/cti-commons/i18n of aem-cti-commons (keys used by the ported blocks)
const I18N = {
  es: {
    'Mobile menu': 'Menú móviles',
    'Main navigation': 'Menú principal',
    'Links of interest': 'Enlaces de interés',
    'Corporate information': 'Información corporativa',
    'Bankinter corporate links': 'Enlaces corporativos Bankinter',
    Search: 'Buscar',
    'Bankinter sites': 'Sites Bankinter',
    Sections: 'Menú soluciones',
    'Show sections': 'Mostrar soluciones',
  },
  pt: {
    'Mobile menu': 'Menu móvel',
    'Main navigation': 'Menu principal',
    'Links of interest': 'Links de interesse',
    'Corporate information': 'Informação corporativa',
    'Bankinter corporate links': 'Links corporativos Bankinter',
    Search: 'Pesquisar',
    'Bankinter sites': 'Sites Bankinter',
    Sections: 'Menu soluções',
    'Show sections': 'Mostrar soluções',
  },
  fr: {
    'Mobile menu': 'Menu mobile',
    'Main navigation': 'Menu principal',
    'Links of interest': 'Liens utiles',
    'Corporate information': 'Informations institutionnelles',
    'Bankinter corporate links': 'Liens institutionnels Bankinter',
    Search: 'Rechercher',
    'Bankinter sites': 'Sites Bankinter',
    Sections: 'Menu solutions',
    'Show sections': 'Afficher les solutions',
  },
};

/** Text of the page language (html lang), the English key otherwise. */
export const t = (key) => I18N[document.documentElement.lang.substring(0, 2)]?.[key] || key;

export const cls = (...values) => values.filter((v) => v && v.trim()).map((v) => v.trim()).join(' ');

/** null/false/'' attributes are skipped, true renders an empty attribute (as HTL). */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([name, value]) => {
    if (value === true) node.setAttribute(name, '');
    else if (value !== null && value !== undefined && value !== false && value !== '') {
      node.setAttribute(name, value);
    }
  });
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  return node;
}

/** Nodes separated by a space, as HTL leaves them: it is part of the gap between inline links. */
export const spaced = (nodes) => nodes.flatMap((node, i) => (i ? [' ', node] : [node]));

/** Path without .html, /index or trailing slash ('/' stays). */
export function normalizePath(path) {
  const clean = (path || '').replace(/\.(plain\.)?html$/, '').replace(/\/index$/, '').replace(/\/+$/, '');
  return clean || '/';
}

/**
 * Links.resolve of cti-commons: pages of this site as root-relative paths, external URLs as they
 * are; anything that is not http(s), mailto, tel or a path is dropped.
 */
export function resolveLink(value) {
  const raw = (value || '').trim();
  if (!raw) return null;
  if (raw.startsWith('#')) return raw;
  try {
    const url = new URL(raw, window.location.href);
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return null;
    if (url.origin === window.location.origin || EDS_HOSTS.test(url.hostname)) {
      return `${url.pathname.replace(/\.html$/, '')}${url.search}${url.hash}`;
    }
    return url.href;
  } catch (e) {
    return null;
  }
}

/** HeaderNavigationItem.tracking: lower case, without accents, joined by '>'. */
export function tracking(...parts) {
  return parts.filter((p) => p && p.trim())
    .map((p) => p.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
    .join('>');
}

export const cellText = (cell) => (cell?.textContent || '').trim();
export const cellFlag = (cell) => cellText(cell).toLowerCase() === 'true';
export const cellLink = (cell) => cell?.querySelector('a[href]');
export const cellHref = (cell) => resolveLink(cellLink(cell)?.getAttribute('href') || cellText(cell));

/** src of an image cell: picture/icon image, or a link/path to the image (an SVG in the code). */
export function cellImage(cell) {
  const img = cell?.querySelector('img');
  if (img) return img.getAttribute('src');
  return cellHref(cell);
}

/**
 * Reads a key-value block: two-cell rows "field | value" (fields: the names of the AEM dialog) and
 * list rows "kind | cell | cell..." (kinds: the multifields of the dialog, one row per entry).
 * @returns {{ cells: Object<string, Element>, lists: Object<string, Element[][]> }}
 */
export function readBlock(block, fields, kinds = []) {
  const names = new Map(fields.map((name) => [toClassName(name), name]));
  const lists = Object.fromEntries(kinds.map((kind) => [kind, []]));
  const cells = {};
  [...block.children].forEach((row) => {
    const [key, ...values] = [...row.children];
    const id = toClassName(cellText(key));
    if (kinds.includes(id)) lists[id].push(values);
    else if (names.has(id)) [cells[names.get(id)]] = values;
  });
  return { cells, lists };
}

export const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

/**
 * Card pattern (a group component and its card components): the card blocks that follow the group
 * block in its section become its cards, as the child components of the AEM container. They are
 * detached here and the group appends them where its markup needs them; they are decorated next.
 */
export function adoptCards(block, cardName) {
  const cards = [];
  let next = block.parentElement.nextElementSibling;
  while (next?.classList.contains(`${cardName}-wrapper`)) {
    const following = next.nextElementSibling;
    const card = next.querySelector(`:scope > .${cardName}`);
    if (card) cards.push(card);
    next.remove();
    next = following;
  }
  cards.forEach((card) => card.remove());
  return cards;
}

/** Configuration the group shares with its cards (the parent ValueMap the AEM cards read). */
const groupConfigs = new WeakMap();
export const setGroupConfig = (group, config) => groupConfigs.set(group, config);
export const groupConfig = (card, groupName) => groupConfigs.get(card.closest(`.${groupName}.block`)) || {};

/** LinkUtils.tracking: without accents, only letters, digits, spaces, _ and -, lower case. */
export function plainTracking(value) {
  const plain = (value || '').trim().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^ a-zA-Z0-9_-]/g, '')
    .toLowerCase()
    .trim();
  return plain || null;
}

/** LinkUtils.iconNameOrNull: icon modifier without the icon-- prefix. */
export function iconName(value) {
  const name = (value || '').trim().toLowerCase().replace(/^icon--/, '');
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) ? name : null;
}

/** Root of the site in the content tree ('' when the site is the whole repository). */
export function getSiteRoot() {
  const root = normalizePath(getMetadata('site-root'));
  return root === '/' ? '' : root;
}

/** Language root of the current page (e.g. /lu/es), or null outside a language tree. */
export function getLanguageRoot(path = window.location.pathname) {
  const siteRoot = getSiteRoot();
  if (!siteRoot || !normalizePath(path).startsWith(`${siteRoot}/`)) return null;
  const [language] = normalizePath(path).substring(siteRoot.length + 1).split('/');
  return LANGUAGE.test(language) ? `${siteRoot}/${language}` : null;
}

export const languageOf = (languageRoot) => languageRoot.split('/').pop().replace('_', '-');

let siteIndex;

/**
 * Rows of the query index of the site (path, title, nav-title, hide-in-nav, nav-order); path is
 * normalised for comparisons, href is the URL of the page (/lu/es/ for a folder page).
 * @returns {Promise<Array<{path: string, href: string, title: string, hideInNav: boolean,
 *   order: number}>>}
 */
export function fetchSiteIndex() {
  if (!siteIndex) {
    siteIndex = fetch(`${getSiteRoot()}/query-index.json?limit=2000`)
      .then((resp) => (resp.ok ? resp.json() : { data: [] }))
      .then(({ data = [] }) => data.map((row) => ({
        path: normalizePath(row.path),
        href: row.path,
        title: (row['nav-title'] || row.title || '').trim(),
        hideInNav: `${row['hide-in-nav']}`.toLowerCase() === 'true',
        order: Number.parseFloat(row['nav-order']),
        lastModified: Number(row.lastModified) || 0,
      })))
      .catch(() => []);
  }
  return siteIndex;
}

/** Child pages of a path in site order: nav-order, then index order. */
export function childrenOf(rows, parent) {
  const base = normalizePath(parent);
  return rows
    .map((row, position) => ({ row, position }))
    .filter(({ row }) => row.path.startsWith(`${base}/`) && !row.path.substring(base.length + 1).includes('/'))
    .sort((a, b) => (Number.isNaN(a.row.order) ? Infinity : a.row.order)
      - (Number.isNaN(b.row.order) ? Infinity : b.row.order) || a.position - b.position)
    .map(({ row }) => row);
}

/** Title of the current page: navigation title, then title (as Core Breadcrumb). */
export function currentPageTitle() {
  return getMetadata('nav-title') || getMetadata('og:title') || document.title;
}
