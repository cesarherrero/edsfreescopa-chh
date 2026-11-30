/*
 * Simple Info Card: port of cti-commons/components/simple-info-card (one item of a Simple Info).
 * Fields: title, text, image, alt, view (square/line), itemIcon, color and the link (linkText,
 * link,
 * linkTarget, icon). The column wrapper is set by the group (simple-info), as in AEM.
 */
import {
  cellImage, el, groupConfig, readBlock, resolveLink,
} from '../../scripts/cti-commons.js';
import { bullets, richContent } from '../../scripts/cti-atoms.js';

export const FIELDS = ['title', 'text', 'image', 'alt', 'view', 'itemIcon', 'color', 'linkText', 'link',
  'linkTarget', 'icon'];
const COLORS = ['orange', 'yellow', 'cyan', 'gray-dark', 'gray-business', 'bkj-yellow', 'bkj-red', 'bkj-blue',
  'bkj-turquoise', 'bki-orange', 'bki-green', 'ca-grey-input'];
const COOKIE_SETTINGS_LINK = '#cookie-settings';
const NO_TITLE = '[sin titulo]';
const COMPONENT_NAMES = { 1: 'simple info una columna', 2: 'simple info dos columnas', 3: 'simple info tres columnas' };

/** SimpleInfoCard.tracking: blank is [sin titulo]. */
const tracking = (value) => (value?.trim()
  ? value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() : NO_TITLE);

/** SimpleInfoCard model (also read by the group: emptiness and colour). */
export function cardModel(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => (cells[name]?.textContent || '').trim();
  const m = {
    cells,
    title: value('title') || null,
    // DA lists carry no class: the legacy Simple Info lists are .list_bullets
    text: bullets(richContent(cells.text)),
    linkText: value('linkText') || null,
    icon: value('icon') || null,
    color: COLORS.includes(value('color')) ? value('color') : null,
  };
  const rawLink = cells.link?.querySelector('a[href]')?.getAttribute('href') || value('link');
  const link = rawLink && !/^javascript:/i.test(rawLink) ? rawLink : null;
  if (link && (m.linkText || m.title)) {
    m.url = resolveLink(link);
    m.linkTarget = value('linkTarget') === 'true' ? '_blank' : value('linkTarget') || null;
    m.cookieSettings = link === COOKIE_SETTINGS_LINK;
  }
  m.image = cellImage(cells.image);
  if (m.image) {
    m.imageAlt = value('alt');
  } else if (['square', 'line'].includes(value('view')) && (value('view') === 'line' || value('itemIcon'))) {
    m.view = value('view');
    m.itemIcon = value('itemIcon') || null;
  }
  m.empty = !m.title && !m.text && !m.url && !m.image && !m.view;
  return m;
}

export default function decorate(block) {
  const m = cardModel(block);
  const group = groupConfig(block, 'simple-info');
  block.textContent = '';
  if (m.empty) return;
  const titleTag = `h${group.titleLevel || 3}`;
  const img = m.image ? el('img', { src: m.image }) : null;
  img?.setAttribute('alt', m.imageAlt || '');
  block.append(el(
    'div',
    {},
    img ? el('div', { class: 'simple-info__image' }, el('div', { class: 'simple-info__image-base' }), img) : null,
    m.view === 'square' ? el('div', { class: 'simple-info__square mb-24' }, el('span', { 'aria-hidden': 'true', class: `icon icon--${m.itemIcon}` })) : null,
    m.view === 'line' ? el(
      'div',
      { class: 'section-heading section-heading_second mb-24' },
      m.itemIcon ? el('span', { 'aria-hidden': 'true', class: `icon icon--${m.itemIcon}` }) : null,
      el('div', { class: 'section-heading__line' }),
    ) : null,
    m.title || m.text ? el(
      'div',
      { class: `simple-info__text ${m.url ? 'mb-24 mb-sm-40' : ''}`.trim() },
      m.title ? el(titleTag, { class: `simple-info__title font-family-bk-text ${group.titleSize || 'h4'} mb-24` }, m.title) : null,
      m.text,
    ) : null,
  ));
  if (m.url) {
    const a = el(
      'a',
      {
        href: m.url,
        title: m.title,
        'aria-label': m.linkText ? null : m.title,
        target: m.linkTarget,
        rel: m.linkTarget === '_blank' ? 'noopener noreferrer' : null,
        class: 'text-link',
        'data-track': 'true',
        'data-type': 'boton',
        'data-position': `${tracking(m.title)};${NO_TITLE}`,
        'data-element': tracking(m.linkText),
        'data-description': m.color,
        'data-component-name': COMPONENT_NAMES[group.columns || 2],
        'data-simple-info-cookie-settings': m.cookieSettings || null,
      },
      m.icon ? el('span', { class: `icon icon--${m.icon}`, 'aria-hidden': 'true' }) : null,
      ` ${m.linkText || ''} `,
      el('span', { class: 'icon icon--arrow-right-2-16 icon--24', 'aria-hidden': 'true' }),
    );
    if (m.cookieSettings) {
      a.addEventListener('click', (event) => {
        event.preventDefault();
        window.OneTrust?.ToggleInfoDisplay?.();
        a.dispatchEvent(new CustomEvent('simple-info:cookie-settings', { bubbles: true }));
      });
    }
    block.append(a);
  }
}
