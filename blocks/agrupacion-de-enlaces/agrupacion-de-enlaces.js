/*
 * Agrupación de Enlaces: port of cti-commons/components/agrupacion-de-enlaces. Group of the Card
 * pattern (the Enlace Card blocks that follow it); variants list, download-box (Enlaces de
 * Descarga), download-docs (Grupo enlaces de descarga), anchor-box, home-documents and
 * last-updates (pages of the root, newest first, from the query index of the site).
 * Fields: the AEM dialog ones (variant, columns, docsColumns, anchorColumns, spacing...) and the
 * Title atom of the grey band (title, titleType...).
 */
import {
  adoptCards, cellFlag, cellHref, cellText, cls, el, fetchSiteIndex, normalizePath, plainTracking,
  readBlock, setGroupConfig,
} from '../../scripts/cti-commons.js';
import { ATOM_FIELDS, atoms, fields } from '../../scripts/cti-atoms.js';
import { itemFor, preparedItems } from '../enlace-card/enlace-card.js';

const FIELDS = ['variant', 'listType', 'id', 'analyticsName', 'columns', 'docsColumns', 'anchorColumns',
  'anchorSpacing', 'spacing', 'boxBorder', 'greyBand', 'boxBackground', 'titleSize', 'documentsTitle',
  'updatesTitle', 'updatesRoot', 'updatesLimit', ...ATOM_FIELDS.title()];
const VARIANTS = ['list', 'download-box', 'download-docs', 'anchor-box', 'home-documents', 'last-updates'];
const BOX_CLASS = 'content-box icon-hover-lift__container content-box--icon-display';
const BOX_BACKGROUNDS = ['cyan', 'yellow', 'orange', 'light-grey-100'];
const SIZES = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const LABELS = {
  es: { documents: 'Documentos', download: 'Descargar', updates: 'Últimas actualizaciones' },
  pt: { documents: 'Documentos', download: 'Descarregar', updates: 'Últimas atualizações' },
  en: { documents: 'Documents', download: 'Download', updates: 'Last updates' },
};
const IS_UE = /\.(stage-ue|ue)\.da\.live$/.test(window.location.hostname);

const label = (key) => (LABELS[document.documentElement.lang.substring(0, 2)] || LABELS.en)[key];

function breakpointColumn(columns, breakpoint) {
  if (columns === '2') return ` col-${breakpoint}-6`;
  if (columns === '3') return ` col-${breakpoint}-4`;
  return '';
}

/** last-updates: descendants of the root, newest first, with their path below the root. */
async function readUpdates(root, limit) {
  if (!root?.startsWith('/')) return [];
  const base = normalizePath(root);
  const rows = await fetchSiteIndex();
  const titles = new Map(rows.map((row) => [row.path, row.title || row.path.split('/').pop()]));
  return rows.filter((row) => row.path.startsWith(`${base}/`) && row.lastModified)
    .sort((a, b) => b.lastModified - a.lastModified)
    .slice(0, limit)
    .map((row) => {
      const parts = row.path.substring(base.length + 1).split('/');
      const breadcrumb = parts.map((_, i) => titles.get(`${base}/${parts.slice(0, i + 1).join('/')}`) || parts[i]).join(' / ');
      const date = new Date(row.lastModified * (row.lastModified < 1e12 ? 1000 : 1));
      const pad = (n) => String(n).padStart(2, '0');
      return {
        breadcrumb, url: row.href, date: `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`,
      };
    });
}

function renderUpdates(id, title, updates, analyticsName) {
  return el(
    'div',
    { id, class: 'content-list' },
    el('h4', { class: 'h5 font-weight-bold mb-24' }, title || label('updates')),
    el('div', { class: 'content-list__content' }, el('ul', {}, updates.map((update) => el(
      'li',
      { class: 'component-list__item row' },
      el('a', {
        class: 'component-list__link col-12 col-md-8 col-lg-9',
        href: update.url,
        'data-track': 'true',
        'data-type': 'enlace',
        'data-position': '[sin titulo];[sin titulo]',
        'data-element': plainTracking(update.breadcrumb)?.replace(/\s+/g, ' '),
        'data-component-name': analyticsName,
      }, el('div', { class: 'component-list__title' }, update.breadcrumb)),
      el('div', { class: 'component-list__date col-md-4 col-lg-3' }, update.date),
      el('span', { class: 'component-list__icon icon icon--arrow-right-16 icon--24', 'aria-hidden': 'true' }),
    )))),
  );
}

export default async function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const variant = VARIANTS.includes(value('variant')) ? value('variant') : 'list';
  const id = value('id') || null;
  const authoredName = plainTracking(value('analyticsName'));
  const analyticsName = authoredName
    || { 'home-documents': 'documents home', 'last-updates': 'last updates' }[variant] || null;
  const cards = adoptCards(block, 'enlace-card');
  // AEM wrapper class of a Core panel container
  block.classList.add('panelcontainer');

  if (variant === 'last-updates') {
    const limit = Math.min(Number.parseInt(value('updatesLimit'), 10) || 10, 50);
    const updates = await readUpdates(cellHref(cells.updatesRoot), limit < 1 ? 10 : limit);
    block.textContent = '';
    if (updates.length) block.append(renderUpdates(id, value('updatesTitle'), updates, analyticsName));
    return;
  }

  let columns = value(variant === 'anchor-box' ? 'anchorColumns' : (variant === 'download-docs' && 'docsColumns') || 'columns');
  if (!['1', '2', '3'].includes(columns)) columns = variant === 'anchor-box' ? '3' : '2';
  const spacing = ['mb-0', 'mb-40'].includes(value(variant === 'anchor-box' ? 'anchorSpacing' : 'spacing'))
    ? value(variant === 'anchor-box' ? 'anchorSpacing' : 'spacing') : 'mb-40';
  const greyBand = variant === 'download-box' && cellFlag(cells.greyBand);
  const boxBorder = cellFlag(cells.boxBorder);
  const boxBackground = value('boxBackground');
  const documentsTitle = value('documentsTitle') || null;
  const config = {
    variant,
    analyticsName,
    documentsTitle,
    cardTag: ['list', 'anchor-box'].includes(variant) ? 'li' : 'div',
    boxClass: cls(BOX_CLASS, boxBorder ? 'content-box--border' : '', BOX_BACKGROUNDS.includes(boxBackground) ? `content-box--bg-${boxBackground}` : ''),
    titleClass: SIZES.includes(value('titleSize')) ? value('titleSize') : 'h5',
    downloadLabel: label('download'),
  };
  setGroupConfig(block, config);

  const items = await Promise.all(cards.map((card) => itemFor(card, variant, documentsTitle)));
  cards.forEach((card, i) => preparedItems.set(card, items[i]));
  const shown = cards.filter((_, i) => items[i] || IS_UE);
  const valid = items.filter(Boolean);
  block.textContent = '';
  if (!valid.length && !IS_UE) return;

  const lastValid = shown.filter((card) => preparedItems.get(card)).pop();
  const cardClass = {
    'download-box': `col-12${breakpointColumn(columns, 'lg')} mb-24`,
    'download-docs': `col-12${breakpointColumn(columns, 'md')} mb-40`,
    'anchor-box': `content-swap__inner icon-hover-lift__container ${valid.length === 1 ? 'col-12' : 'col-10'} col-md-12${breakpointColumn(columns, 'lg') || ' col-lg-12'}`,
    'home-documents': 'component-box__list',
  }[variant] || '';
  shown.forEach((card) => {
    const extra = variant === 'home-documents' && preparedItems.get(card) && card !== lastValid ? ' mb-32' : '';
    if (cardClass) card.classList.add(...`${cardClass}${extra}`.split(' '));
  });

  const f = fields(cells);
  let root;
  switch (variant) {
    case 'download-box': {
      const row = el('div', { id, class: `row ${greyBand ? 'mb-0' : spacing}` }, shown);
      root = greyBand
        ? el('div', { class: `agrupacion-de-enlaces__band ${spacing}` }, atoms(f).title('agrupacion-de-enlaces__band-title'), row)
        : row;
      break;
    }
    case 'download-docs':
      root = el('div', { id, class: 'row' }, shown);
      break;
    case 'anchor-box':
      root = el(
        'div',
        { id, class: `content-swap equal-size ${spacing}` },
        el('div', { class: 'row smart-assistant__banners' }, el('div', { class: 'col-12' }, el('ul', { class: 'content-swap__list row' }, shown))),
      );
      break;
    case 'home-documents':
      root = el(
        'div',
        { id, class: 'component-box__item component-box__item--row component-box-document-home' },
        el('div', { class: 'component-box__title-box component-box__title-box--orange' }, el('span', { class: 'component-box__title' }, documentsTitle || label('documents'))),
        el('div', { class: 'component-box__box' }, shown),
      );
      break;
    default:
      root = el('ul', { id, class: value('listType') || null }, shown);
  }
  block.append(root);
}
