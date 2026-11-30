/*
 * Enlace Card: port of cti-commons/components/enlace-card (one link of an Agrupación de Enlaces).
 * Fields (the Button ones and the card ones): title, linkText, link, linkTarget, icon,
 * colorModifier, detailIcon, hiddenLinkText. The group decides the variant and wraps the card in
 * its list item or column; the card renders the inside of the box (EnlaceCard + AgrupacionDeEnlaces
 * item rules).
 */
import {
  cellText, el, fetchSiteIndex, groupConfig, iconName, normalizePath, plainTracking, readBlock,
  resolveLink,
} from '../../scripts/cti-commons.js';

export const FIELDS = ['title', 'linkText', 'link', 'linkTarget', 'icon', 'colorModifier', 'detailIcon',
  'hiddenLinkText'];
const COOKIE_SETTINGS_LINK = '#cookie-settings';
const PLACEHOLDER = '[sin titulo]';
const DEFAULT_ICON = 'document-16';
const DEFAULT_DETAIL_ICON = 'download-16';
const DETAIL_ICONS = [DEFAULT_DETAIL_ICON, 'arrow-right-16'];
const COLORS = ['yellow', 'orange', 'cyan'];
const ANCHOR_COLORS = ['yellow', 'orange', 'cyan', 'bluefourth', 'yellow-100', 'orange-50'];
const ANCHOR_DETAIL_ICON = 'arrow-right-2-16 icon--rotate-270';
const SAFE_SCHEMES = ['http', 'https', 'mailto', 'tel'];

/** Card blocks prepared by the group: their item, computed once for the whole group. */
export const preparedItems = new WeakMap();

function safeLink(link) {
  // eslint-disable-next-line no-control-regex
  const scheme = (link || '').replace(/[\x00-\x20]/g, '').match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  return link && !(scheme && !SAFE_SCHEMES.includes(scheme[1].toLowerCase())) ? link : null;
}

function fileExtension(link) {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:(?!\/\/)/.test(link)) return null;
  const path = link.replace(/[?#].*$/, '').replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/]*/, '');
  const name = path.substring(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot < 1 ? null : plainTracking(name.substring(dot + 1));
}

/** AgrupacionDeEnlaces.itemFor: null when the card renders nothing. */
export async function itemFor(card, variant, documentsTitle) {
  const { cells } = readBlock(card, FIELDS);
  const value = (name) => cellText(cells[name]);
  const title = value('title') || null;
  const rawLink = cells.link?.querySelector('a[href]')?.getAttribute('href') || value('link');
  const link = safeLink(rawLink || null);
  let linkText = value('linkText') || null;
  if (!linkText && link?.startsWith('/')) {
    const page = (await fetchSiteIndex()).find((row) => row.path === normalizePath(link));
    linkText = page?.title || null;
  }
  if (!link || (!linkText && !title)) return null;
  const linkTarget = value('linkTarget') === 'true' ? '_blank' : value('linkTarget') || null;
  const url = resolveLink(link) || link;
  const text = plainTracking(linkText);
  const position = `${text || PLACEHOLDER};${PLACEHOLDER}`;
  const item = {
    title, linkText, url, linkTarget, position, cookieSettings: false,
  };
  switch (variant) {
    case 'download-box':
      return {
        ...item,
        icon: iconName(value('icon')) || DEFAULT_ICON,
        detailIcon: DETAIL_ICONS.includes(value('detailIcon')) ? value('detailIcon') : DEFAULT_DETAIL_ICON,
        colorModifier: COLORS.includes(value('colorModifier')) ? value('colorModifier') : null,
        fileExtension: fileExtension(link),
      };
    case 'download-docs':
      return {
        ...item,
        linkTarget: '_blank',
        position: null,
        icon: iconName(value('icon')),
        textHidden: value('hiddenLinkText') === 'true',
      };
    case 'anchor-box':
      return {
        ...item,
        icon: iconName(value('icon')) || DEFAULT_ICON,
        detailIcon: iconName(value('detailIcon')) || ANCHOR_DETAIL_ICON,
        colorModifier: ANCHOR_COLORS.includes(value('colorModifier')) ? value('colorModifier') : null,
      };
    case 'home-documents': {
      const box = plainTracking(documentsTitle || 'Documentos');
      return {
        ...item, linkTarget: '_blank', position: `${box || PLACEHOLDER};${PLACEHOLDER}`, fileExtension: fileExtension(link),
      };
    }
    default: {
      const cookieSettings = link === COOKIE_SETTINGS_LINK;
      return {
        ...item, linkTarget: cookieSettings ? '_self' : linkTarget, cookieSettings, position: `${PLACEHOLDER};${PLACEHOLDER}`,
      };
    }
  }
}

const linkAttrs = (item) => ({
  href: item.url,
  title: item.title,
  'aria-label': item.linkText ? null : item.title,
  target: item.linkTarget,
  rel: item.linkTarget === '_blank' ? 'noopener noreferrer' : null,
});

const iconClass = (item) => `icon icon--${item.icon} icon--48 justify-content-center align-items-center content-box-simple__cuadradro${item.colorModifier ? ` content-box-simple__cuadradro--${item.colorModifier}` : ''}`;
const detailClass = (item) => `icon icon--${item.detailIcon} icon--24 content-box-simple__detail align-self-center`;

function simpleBox(item, smart) {
  return el(
    'span',
    { class: `content-box__content content-box-simple${smart ? ' content-box-simple--smart' : ''}` },
    el('span', { class: iconClass(item) }),
    item.linkText ? el('span', { class: 'content-box-simple__texto align-self-center flex-fill' }, item.linkText) : null,
    el('span', { class: detailClass(item) }),
  );
}

/** enlace-card.html for each variant. */
export function renderItem(item, variant, group) {
  const tracking = {
    'data-track': 'true',
    'data-type': 'enlace',
    'data-position': item.position,
    'data-element': plainTracking(item.linkText),
    'data-component-name': group.analyticsName,
  };
  switch (variant) {
    case 'download-box':
      return el('div', { class: group.boxClass }, el('a', {
        class: 'content-box-simple__link',
        ...linkAttrs(item),
        ...tracking,
        'data-file-name': plainTracking(item.linkText),
        'data-file-extension': item.fileExtension,
        'data-description-de': item.colorModifier,
      }, simpleBox(item, false)));
    case 'download-docs':
      return el('div', { class: 'content-box content-box__docs icon-hover-lift__container' }, el(
        'a',
        { class: 'content-box__content', ...linkAttrs(item) },
        item.linkText && !item.textHidden ? el('span', { class: group.titleClass }, item.linkText) : null,
        item.linkText && item.textHidden ? el('span', { class: 'sr-only' }, item.linkText) : null,
        item.icon ? el('span', { class: `icon icon--${item.icon}` }) : null,
      ));
    case 'home-documents':
      return el(
        'a',
        {
          class: 'component-box__list-item',
          ...linkAttrs(item),
          'data-track': 'true',
          'data-type': 'enlace',
          'data-position': item.position,
          'data-component-name': group.analyticsName,
          'data-file-name': plainTracking(item.linkText),
          'data-file-extension': item.fileExtension,
        },
        el('div', { class: 'component-box__list-col' }, item.linkText ? el('span', { class: 'component-box__list-text' }, item.linkText) : null),
        el('div', { class: 'component-box__list-col' }, el(
          'div',
          { class: 'component-box__list-link' },
          el('span', { class: 'icon--download-16 icon--24', 'aria-hidden': 'true' }),
          el('span', { class: 'sr-only' }, group.downloadLabel),
        )),
      );
    case 'anchor-box':
      return el('div', { class: 'content-box content-box--icon-display' }, el('a', {
        class: 'content-box-simple__link content-box-simple__link--smart',
        ...linkAttrs(item),
        ...tracking,
        'data-description-de': item.colorModifier,
      }, simpleBox(item, true)));
    default: {
      const a = el('a', {
        ...linkAttrs(item),
        'data-target': item.cookieSettings ? 'one-trust-modal' : null,
        ...tracking,
        'data-agrupacion-de-enlaces-cookie-settings': item.cookieSettings || null,
      }, item.linkText);
      if (item.cookieSettings) {
        a.addEventListener('click', (event) => {
          event.preventDefault();
          window.OneTrust?.ToggleInfoDisplay?.();
        });
      }
      return a;
    }
  }
}

export default async function decorate(block) {
  const group = groupConfig(block, 'agrupacion-de-enlaces');
  const variant = group.variant || 'list';
  const item = preparedItems.has(block) ? preparedItems.get(block)
    : await itemFor(block, variant, group.documentsTitle);
  block.textContent = '';
  if (!item) return;
  const content = renderItem(item, variant, group);
  if (group.cardTag === 'li') {
    // the AEM card wrapper is the li itself: the block element takes its place
    const li = el('li', { class: block.className.replace(/\bblock\b/, '').trim() }, content);
    [...block.attributes].filter(({ name }) => name.startsWith('data-aue-'))
      .forEach(({ name, value }) => li.setAttribute(name, value));
    li.classList.remove('block');
    block.replaceWith(li);
  } else {
    block.append(content);
  }
}
