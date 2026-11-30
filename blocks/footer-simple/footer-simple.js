/*
 * Footer Simple: port of cti-commons/components/footer-simple (top part of the site footer).
 * Same fields and markup: simple = white footer of bankinter.lu (legacy .footer), advanced = grey
 * footer of bankinter.com (legacy .footer-gray) with up to four columns of links.
 * Rows: "field | value" (mode, logo, logoLink, logoText, hideLanguages), "legal | type | link |
 * text" rows (type link or cookies) and "column | title | links" rows (a list of links).
 * Language links are automatic, as in AEM: one per language root of the site (query index), to
 * the visited page in that language or, when it does not exist there, to the language root.
 */
import {
  cellFlag, cellHref, cellImage, cellLink, cellText, el, fetchSiteIndex, getLanguageRoot,
  getSiteRoot, languageOf, normalizePath, readBlock, resolveLink, spaced, t, tracking,
} from '../../scripts/cti-commons.js';

const FIELDS = ['mode', 'logo', 'logoLink', 'logoText', 'hideLanguages'];
const MAX_COLUMNS = 4;
const LANGUAGE = /^[a-z]{2}([_-][a-z]{2})?$/i;

const track = (element) => ({
  'data-track': 'true', 'data-type': 'enlace', 'data-position': 'pie', 'data-element': element,
});

const capitalize = (text) => text.charAt(0).toLocaleUpperCase() + text.substring(1);

/** Name of the language in that language (Español, Português, English). */
function languageName(language) {
  try {
    return capitalize(new Intl.DisplayNames([language], { type: 'language' }).of(language));
  } catch (e) {
    return language;
  }
}

async function readLanguages() {
  const current = normalizePath(window.location.pathname);
  const languageRoot = getLanguageRoot(current);
  if (!languageRoot) return [];
  const siteRoot = getSiteRoot();
  const rows = await fetchSiteIndex();
  const byPath = new Map(rows.map((row) => [row.path, row]));
  const relative = current.substring(languageRoot.length);
  const roots = rows.filter((row) => {
    const rest = row.path.substring(siteRoot.length + 1);
    return row.path.startsWith(`${siteRoot}/`) && !rest.includes('/') && LANGUAGE.test(rest);
  }).sort((a, b) => (Number.isNaN(a.order) ? Infinity : a.order)
    - (Number.isNaN(b.order) ? Infinity : b.order) || a.path.localeCompare(b.path));
  const links = roots.map((root) => {
    const target = byPath.get(`${root.path}${relative}`) || root;
    const language = languageOf(root.path);
    const text = languageName(language);
    return {
      text,
      url: target.href,
      language,
      current: root.path === languageRoot,
      tracking: tracking(text),
    };
  });
  return links.length < 2 ? [] : links;
}

function readLegal(rows) {
  return rows.map(([typeCell, linkCell, textCell]) => {
    const cookies = cellText(typeCell) === 'cookies';
    const url = cookies ? null : cellHref(linkCell);
    const text = cellText(textCell) || (cookies ? '' : cellText(cellLink(linkCell)));
    if (!text || (!url && !cookies)) return null;
    return {
      text, url, cookies, tracking: tracking(text),
    };
  }).filter(Boolean);
}

function readColumns(rows) {
  return rows.slice(0, MAX_COLUMNS).map(([titleCell, linksCell]) => {
    const links = [...(linksCell?.querySelectorAll('a[href]') || [])].map((a) => {
      const url = resolveLink(a.getAttribute('href'));
      const text = a.textContent.trim();
      const newWindow = a.target === '_blank';
      return url && text ? {
        text, url, newWindow, tracking: tracking(text),
      } : null;
    }).filter(Boolean);
    return { title: cellText(titleCell), links };
  }).filter((column) => column.title || column.links.length);
}

/** OneTrust cookie settings: the javascript: URL of the live is replaced by a listener. */
function legalLink(link, className) {
  if (!link.cookies) {
    return el('a', { href: link.url, class: className, ...track(link.tracking) }, link.text);
  }
  const a = el('a', {
    href: '#', 'data-target': 'one-trust-modal', target: '_self', ...track(link.tracking),
  }, link.text);
  a.addEventListener('click', (event) => {
    event.preventDefault();
    window.OneTrust?.ToggleInfoDisplay();
  });
  return a;
}

function logo(model, className) {
  return el(
    model.logoUrl ? 'a' : 'span',
    { href: model.logoUrl, class: className, ...track('logo') },
    el('img', { class: 'logo__image', src: model.logo, alt: '' }),
    model.logoText ? el('span', { class: 'sr-only' }, model.logoText) : null,
  );
}

function languageLink(link, attrs = {}) {
  return el('a', {
    href: link.url,
    ...attrs,
    lang: link.language,
    hreflang: link.language,
    'aria-current': link.current ? 'page' : null,
    ...track(link.tracking),
  }, link.text);
}

function renderSimple(m) {
  return el(
    'footer',
    { class: 'footer hidden-launcher', 'aria-label': t('Corporate information') },
    el('div', { class: 'container' }, el(
      'div',
      { class: 'row' },
      el(
        'div',
        { class: 'col-12 col-xl-3' },
        m.logo ? logo(m, 'logo logo--luxemburgo') : null,
        m.languages.length ? el('div', { class: 'group_links group_links--state' }, spaced(m.languages.map((l) => languageLink(l)))) : null,
      ),
      m.legalLinks.length ? el(
        'div',
        { class: 'col-12 col-xl-9', role: 'region', 'aria-label': t('Bankinter corporate links') },
        el('div', { class: 'row' }, el('div', { class: 'col-12 legal_links' }, el(
          'div',
          { class: 'group_links' },
          spaced(m.legalLinks.map((link) => legalLink(link, 'text-link text-link--black'))),
        ))),
      ) : null,
    )),
  );
}

function renderAdvanced(m) {
  return el(
    'footer',
    { class: 'footer-gray', 'aria-label': t('Corporate information') },
    el(
      'div',
      { class: 'container' },
      m.logo ? el('div', { class: 'row' }, el('div', { class: 'col-12 col-md-6 col-lg-4' }, logo(m, 'logo'))) : null,
      m.columns.length ? el('div', { class: 'row' }, m.columns.map((column) => el('div', { class: 'col-12 col-md-6 col-lg-3' }, el(
        'ul',
        { class: 'footer__links-corporate' },
        column.title ? el('li', {}, el('span', {}, el('strong', {}, column.title))) : null,
        column.links.map((link) => el('li', {}, el('a', {
          href: link.url,
          target: link.newWindow ? '_blank' : null,
          rel: link.newWindow ? 'noopener' : null,
          ...track(link.tracking),
        }, link.text))),
      )))) : null,
    ),
    m.legalLinks.length || m.languages.length ? el('div', { class: 'footer__links-secondary' }, el('div', { class: 'container' }, el(
      'div',
      { class: 'row mt-24 mt-sm-32 mb-24 no-gutters' },
      el('div', { class: 'col-12 col-md-8 col-lg-9' }, m.legalLinks.length ? el(
        'ul',
        { class: 'footer__links-legal' },
        spaced(m.legalLinks.map((link) => el('li', {}, legalLink(link)))),
      ) : null),
      m.languages.length ? el('div', { class: 'col-12 col-md-4 col-lg-3' }, el(
        'ul',
        { class: 'footer__links-lang group_links--state' },
        spaced(m.languages.map((link) => el('li', {}, languageLink(link, { 'data-language': link.language })))),
      )) : null,
    ))) : null,
  );
}

export default async function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['legal', 'column']);
  const advanced = cellText(cells.mode) === 'advanced';
  const m = {
    logo: cellImage(cells.logo),
    logoUrl: cellHref(cells.logoLink),
    logoText: cellText(cells.logoText),
    languages: cellFlag(cells.hideLanguages) ? [] : await readLanguages(),
    legalLinks: readLegal(lists.legal),
    columns: advanced ? readColumns(lists.column) : [],
  };
  block.textContent = '';
  if (!m.logo && !m.languages.length && !m.legalLinks.length && !m.columns.length) return;
  block.append(advanced ? renderAdvanced(m) : renderSimple(m));
}
