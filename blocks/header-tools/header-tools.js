/*
 * Header Tools: port of cti-commons/components/header-tools (top rows of the header: OpenText
 * "Enlaces sites bankinter 2020", "Enlaces interes 2020" and the sections bar of "Nav Principal
 * 2020"). Same fields, legacy .header-bk-wem markup and header-tools.js behaviour: on mobile the
 * rows move into the Header Navigation menu while it is open.
 * Rows: "field | value" (mode, main/secondary/iconButton Text, Link, Color, Icon, showSearch) and
 * "site | link | text | current" / "section | link | text" rows (advanced mode).
 */
import {
  cellFlag, cellHref, cellLink, cellText, el, normalizePath, oneOf, readBlock, spaced, t, tracking,
} from '../../scripts/cti-commons.js';

const BUTTONS = ['main', 'secondary', 'iconButton'];
const FIELDS = ['mode', 'showSearch', ...BUTTONS.flatMap((b) => ['Text', 'Link', 'Color', 'Icon'].map((f) => `${b}${f}`))];
const COLORS = ['orange', 'cyan', 'yellow', 'blue', 'grey'];
const DEFAULTS = {
  main: ['orange', 'user-16'],
  secondary: ['cyan', 'check-circle-16'],
  iconButton: ['yellow', 'location-16'],
};
// Short names saved by the former icon select (rendered as NAME-16)
const LEGACY_ICONS = ['user', 'check-circle', 'location', 'mail', 'calendar', 'comment', 'euro', 'home', 'star', 'info'];
const ICON_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SEARCH_URL = '/banca/buscador';
const HIDDEN = 'd-none';
const DESKTOP = window.matchMedia('(min-width: 1200px)');
const LIST_WITH_TOOLS = 'header-bk-wem__list-content--pos-temp';

let blockCount = 0;

function icon(value) {
  const name = (value || '').trim();
  if (LEGACY_ICONS.includes(name)) return `${name}-16`;
  return name !== 'none' && ICON_NAME.test(name) ? name : null;
}

function readButton(cells, prefix) {
  const value = (name) => cells[`${prefix}${name}`];
  const text = cellText(value('Text'));
  const url = cellHref(value('Link'));
  if (!text || !url) return null;
  const [color, defaultIcon] = DEFAULTS[prefix];
  const iconCell = value('Icon');
  return {
    text,
    url,
    color: oneOf(cellText(value('Color')), COLORS, color),
    icon: icon(iconCell ? cellText(iconCell) : defaultIcon),
    tracking: tracking(text),
  };
}

function readLinks(rows, authoredActive) {
  const current = normalizePath(window.location.pathname);
  return rows.map(([linkCell, textCell, currentCell]) => {
    const url = cellHref(linkCell);
    const text = cellText(textCell) || cellText(cellLink(linkCell));
    if (!url || !text) return null;
    const active = authoredActive
      ? cellFlag(currentCell)
      : url.startsWith('/') && (current === normalizePath(url) || current.startsWith(`${normalizePath(url)}/`));
    return {
      text, url, active, tracking: tracking(text),
    };
  }).filter(Boolean);
}

const track = (element) => ({
  'data-track': 'true', 'data-type': 'enlace', 'data-position': 'cabecera', 'data-element': element,
});

function searchItems(id) {
  return [
    el('li', { class: 'header-button__search d-flex d-xl-none order-first order-lg-0' }, el(
      'form',
      {
        role: 'search', class: 'flex-grow-1', action: SEARCH_URL, method: 'get', autocomplete: 'off',
      },
      el(
        'fieldset',
        { class: 'd-flex' },
        el('legend', { class: 'sr-only' }, t('Search')),
        el(
          'button',
          { type: 'submit', class: 'header-button__link-nav--grey-input-50 header-button__link-nav header-button__link-nav--search float-left float-lg-none border-0' },
          el('span', { class: 'icon--search-16 icon--24', 'aria-hidden': 'true' }),
          el('span', { class: 'sr-only' }, t('Search')),
        ),
        el('label', { for: `${id}-search-mobile`, class: 'sr-only' }, t('Search')),
        el('input', {
          type: 'text', id: `${id}-search-mobile`, name: 'text', placeholder: t('Search'), class: 'd-block d-xl-none input-search__corporative',
        }),
      ),
    )),
    el('li', { class: 'd-none d-xl-block box-position-relative' }, el(
      'form',
      {
        role: 'search', action: SEARCH_URL, method: 'get', autocomplete: 'off',
      },
      el(
        'fieldset',
        {},
        el('legend', { class: 'sr-only' }, t('Search')),
        el('div', { class: 'input--slide' }, el(
          'div',
          { class: 'input' },
          el('span', { class: 'input__icon icon icon--search-16', 'aria-hidden': 'true' }),
          el('label', { for: `${id}-search`, class: 'sr-only' }, t('Search')),
          el('input', {
            class: 'input__control text-truncate', type: 'text', id: `${id}-search`, name: 'text', placeholder: t('Search'), minlength: '2',
          }),
        )),
      ),
    )),
  ];
}

function buttonItems(buttons, search) {
  const { main, secondary, iconButton } = buttons;
  return [
    iconButton ? el('li', {}, el(
      'a',
      {
        href: iconButton.url,
        class: `header-button__link-nav--left header-button__link-nav header-button__link-nav--${iconButton.color} header-button__link-nav--small-xs header-button__link-nav--hover`,
        'aria-label': iconButton.text,
        ...track(iconButton.tracking),
      },
      iconButton.icon ? el('span', { class: `icon--${iconButton.icon} icon--24`, 'aria-hidden': 'true' }) : null,
      el('span', { class: 'header-button__link-name-nav' }, iconButton.text),
    )) : null,
    secondary ? el('li', { class: 'order-1 order-sm-0 icon-hover-lift__container' }, el(
      'a',
      {
        href: secondary.url,
        class: `header-button__link-nav header-button__link-nav--${secondary.color} header-button__link-nav--large header-button-cuenta ${search ? 'header-button-cuenta--logged-search' : ''}`.trim(),
        ...track(secondary.tracking),
      },
      secondary.icon ? el('span', { class: `icon--${secondary.icon} icon--24`, 'aria-hidden': 'true' }) : null,
      ` ${secondary.text} `,
    )) : null,
    main ? el('li', { class: 'header-button__nav-access-item header-button__nav-access-item--total-width icon-hover-lift__container' }, el(
      'a',
      {
        href: main.url,
        class: `header-button__link-nav header-button__link-nav--${main.color} header-button__link-nav--large action-box__button`,
        ...track(main.tracking),
      },
      main.icon ? el('span', { class: `icon icon--${main.icon} icon--24`, 'aria-hidden': 'true' }) : null,
      ` ${main.text} `,
    )) : null,
  ];
}

function sectionsBar(home, sections) {
  return el(
    'nav',
    {
      class: 'header-bk-wem__nav-section-sublist d-none d-xl-flex', 'aria-label': t('Sections'), 'data-header-tools-part': 'sections',
    },
    el(
      'div',
      { role: 'list', class: 'container d-block d-xl-flex header-bk-wem__nav-section-sublist-wrapper' },
      el(
        'div',
        { role: 'listitem', class: 'header-bk-wem__nav-section-sublist-link header-bk-wem__nav-section-sublist-link--active' },
        el('a', { href: home.url, class: 'text-link submenu-text-link0', ...track(home.tracking) }, el('span', {}, home.text)),
        sections.length ? el(
          'button',
          {
            type: 'button', class: 'd-xl-none float-right border-0 bg-transparent p-0', 'aria-expanded': 'false', 'aria-label': t('Show sections'), 'data-header-tools-sections-toggle': true,
          },
          el('span', { class: 'icon icon--arrow-down-16 icon--24', 'aria-hidden': 'true' }),
        ) : null,
      ),
      sections.length ? el(
        'div',
        { class: 'd-xl-flex header-bk-wem__nav-section-sublist-expandable d-none', role: 'list', 'data-header-tools-sections': true },
        sections.map((section) => el('div', { class: 'header-bk-wem__nav-section-sublist-link', role: 'listitem' }, el(
          'a',
          {
            href: section.url,
            class: `text-link submenu-text-link ${section.active ? '' : 'text-link--black'}`.trim(),
            'aria-current': section.active ? 'page' : null,
            ...track(section.tracking),
          },
          el('span', {}, section.text),
        ))),
      ) : null,
    ),
  );
}

/* header-tools.js of cti-commons */

function getParts(tools) {
  return {
    sites: tools.querySelector("[data-header-tools-part='sites']"),
    buttons: tools.querySelector("[data-header-tools-part='buttons']"),
    sections: tools.querySelector("[data-header-tools-part='sections']"),
  };
}

function toggleVisible(parts, visible) {
  const collapsible = parts.buttons?.querySelector('[data-header-tools-collapsible]');
  [parts.sites, collapsible, parts.sections]
    .forEach((part) => part?.classList.toggle(HIDDEN, !visible));
}

function integrate(tools, navigation) {
  const content = navigation.querySelector('[data-header-navigation-content]');
  const logo = navigation.querySelector('[data-header-navigation-logo]');
  if (tools.headerToolsHome || !content || !logo) return;
  const parts = getParts(tools);
  // Remember where each block lives to put it back
  tools.headerToolsHome = Object.entries(parts).filter(([, part]) => part).map(([key, part]) => {
    const marker = document.createComment(`header-tools:${key}`);
    part.before(marker);
    return { part, marker };
  });
  // Same order as the live: logo, sites, buttons, menu; sections after the container of the header
  const anchor = logo.nextSibling;
  [parts.sites, parts.buttons].forEach((part) => part && content.insertBefore(part, anchor));
  if (parts.sections) navigation.append(parts.sections);
  navigation.querySelector('.header-bk-wem__list-content')?.classList.add(LIST_WITH_TOOLS);
  toggleVisible(parts, true);
  tools.headerToolsNavigation = navigation;
}

function restore(tools) {
  if (!tools.headerToolsHome) return;
  tools.headerToolsHome.forEach(({ part, marker }) => marker.replaceWith(part));
  tools.headerToolsNavigation.querySelector('.header-bk-wem__list-content')?.classList.remove(LIST_WITH_TOOLS);
  tools.headerToolsHome = null;
  tools.headerToolsNavigation = null;
  toggleVisible(getParts(tools), false);
}

function bind(tools) {
  const toggle = tools.querySelector('[data-header-tools-sections-toggle]');
  const list = tools.querySelector('[data-header-tools-sections]');
  toggle?.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    list.classList.toggle(HIDDEN, !open);
  });
  document.addEventListener('header-navigation:open', (event) => {
    if (!DESKTOP.matches) integrate(tools, event.target);
  });
  document.addEventListener('header-navigation:close', () => restore(tools));
  DESKTOP.addEventListener('change', (event) => {
    if (event.matches) restore(tools);
  });
}

export default function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['site', 'section']);
  const advanced = cellText(cells.mode) === 'advanced';
  const buttons = { main: readButton(cells, 'main') };
  let search = false;
  let sites = [];
  let sections = [];
  if (advanced) {
    search = cellFlag(cells.showSearch);
    buttons.secondary = readButton(cells, 'secondary');
    buttons.iconButton = readButton(cells, 'iconButton');
    sites = readLinks(lists.site, true);
    sections = readLinks(lists.section, false);
  }
  block.textContent = '';
  const hasButtons = Object.values(buttons).some(Boolean) || search;
  if (!hasButtons && !sites.length && !sections.length) return;

  blockCount += 1;
  const id = `header-tools-${blockCount}`;
  const [home, ...rest] = sections;
  const tools = el(
    'header',
    { class: 'header-bk-wem header-bk-wem--container-mobile d-none d-xl-block', 'data-header-tools': true, 'data-header-tools-edit': 'false' },
    el('div', { class: 'container' }, el(
      'div',
      { class: 'header-bk-wem__content' },
      el('div', { class: 'header-bk-wem__nav-section d-none d-xl-flex', 'data-header-tools-part': 'sites' }, sites.length ? el(
        'nav',
        { 'aria-label': t('Bankinter sites') },
        el('ul', { class: 'header-bk-wem__nav-section-list' }, spaced(sites.map((site) => el('li', { class: 'header-bk-wem__nav-section-item' }, el('a', {
          href: site.url,
          class: `header-bk-wem__nav-section-link ${site.active ? 'header-bk-wem__nav-section-link--active header-bk-wem__nav-section-link--disabled' : ''}`.trim(),
          'aria-current': site.active ? 'page' : null,
          ...track(site.tracking),
        }, site.text))))),
      ) : null),
      el('nav', { 'aria-label': t('Links of interest'), 'data-header-tools-part': 'buttons' }, el(
        'ul',
        { class: 'header-button header-tools header-utilities d-none d-xl-flex', 'data-header-tools-collapsible': true },
        search ? searchItems(id) : null,
        buttonItems(buttons, search),
      )),
    )),
    home ? sectionsBar(home, rest) : null,
  );
  block.append(tools);
  bind(tools);
}
