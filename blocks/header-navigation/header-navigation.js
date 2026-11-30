/*
 * Header Navigation: port of cti-commons/components/header-navigation (+ header-navigation-item),
 * OpenText "Nav Principal 2020". Same fields and the same legacy .header-bk-wem markup, so the
 * cti-commons styles apply as they are; behaviour of header-navigation.js (mobile menu, dropdowns).
 * Rows: "field | value" (menuType, navigationRoot, logo, logoFormat, logoAlt, logoLink) and one
 * "item | title | type | link | column 1 | column 2 | column 3" row per Header Navigation Item; a
 * column is a rich text: its first paragraph is the title, its list the links.
 * Simple menu (bankinter.lu): the child pages of the navigation root in the query index.
 */
import {
  cellHref, cellImage, cellLink, cellText, childrenOf, cls, el, fetchSiteIndex, normalizePath,
  oneOf, readBlock, resolveLink, t, tracking,
} from '../../scripts/cti-commons.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

const FIELDS = ['menuType', 'navigationRoot', 'logo', 'logoFormat', 'logoAlt', 'logoLink'];
const HIDDEN = 'd-none';
const DESKTOP = window.matchMedia('(min-width: 1200px)');
const BODY_LOCK = ['overflow--hidden', 'no--scroll'];
const ITEM = '.header-bk-wem__list-item';
const ITEM_OPEN = 'header-bk-wem__list-item--open';
const NAV_OPEN = 'header-bk-wem__nav--open';
const HEADER_SHADOW = 'header-bk-wem__shadow';

// Section heading modifier and default title of each column, fixed by position as in the live
const COLUMN_COLORS = ['cyan', 'yellow', 'orange'];
const COLUMN_TITLES = ['Productos', 'Herramientas', 'Te interesa'];

let itemCount = 0;

function arrow(attrs = {}) {
  return el('span', {
    class: 'icon icon--arrow-left-16 icon--32 d-none', 'header-icon': true, 'aria-hidden': 'true', ...attrs,
  });
}

/** Column of a dropdown: title (first paragraph, default by position) and the links of its list. */
function readColumn(cell, index, itemTitle, id) {
  const links = [...(cell?.querySelectorAll('li') || [])].map((li) => {
    const a = li.querySelector('a[href]');
    const url = resolveLink(a?.getAttribute('href'));
    const text = (a || li).textContent.trim();
    return url && text ? { url, text } : null;
  }).filter(Boolean);
  const heading = cell && [...cell.children].find((c) => !/^(UL|OL)$/.test(c.tagName));
  const title = heading ? heading.textContent.trim() : COLUMN_TITLES[index];
  return {
    id: `${id}-column-${index + 1}`,
    title,
    color: COLUMN_COLORS[index],
    links: links.map((link) => ({ ...link, tracking: tracking(itemTitle, title, link.text) })),
  };
}

/** header-navigation-item.html */
function renderItem(cells) {
  const [titleCell, typeCell, linkCell, ...columnCells] = cells;
  itemCount += 1;
  const id = `header-navigation-item-${itemCount}`;
  const link = cellHref(linkCell);
  const title = cellText(titleCell) || cellText(cellLink(linkCell));
  const columns = cellText(typeCell) === 'dropdown'
    ? columnCells.slice(0, 3).map((cell, i) => readColumn(cell, i, title, id))
      .filter((c) => c.links.length)
    : [];
  if (!title || (!columns.length && !link)) return null;
  const li = el('li', { class: 'header-bk-wem__list-item' });
  moveInstrumentation(titleCell.parentElement, li);
  if (!columns.length) {
    li.append(el('a', {
      href: link,
      class: 'header-bk-wem__sublist-link',
      'header-link-submenu-active': 'false',
      'data-track': 'true',
      'data-type': 'enlace',
      'data-position': 'cabecera',
      'data-element': tracking(title),
    }, arrow(), el('span', {}, title)));
    return li;
  }
  li.append(
    el('a', {
      href: '#',
      class: 'header-bk-wem__sublist-link',
      role: 'button',
      'aria-expanded': 'false',
      'aria-controls': `${id}-submenu`,
      'header-link-submenu-active': 'false',
      'data-track': 'true',
      'data-type': 'enlace',
      'data-position': 'cabecera',
      'data-element': tracking(title),
      'data-header-navigation-toggle': true,
    }, arrow({ 'data-header-navigation-back': true }), el('span', {}, title)),
    el(
      'div',
      {
        id: `${id}-submenu`,
        class: 'header-bk-wem__sublist header-bk-wem__shadow d-none',
        'header-submenu-active': true,
        'data-header-navigation-submenu': true,
      },
      el(
        'div',
        { class: 'header-bk-wem__submenu' },
        el('ul', { class: 'row header-bk-wem__sublistul' }, columns.map((column) => el(
          'li',
          { class: 'header-bk-wem__sublist-title col-12 col-lg-6 col-xl-4' },
          column.title ? el(
            'div',
            { id: column.id, class: `section-heading section-heading--${column.color} my-16` },
            el('p', { class: 'header-bk-wem__sublist-title' }, column.title),
            el('div', { class: 'section-heading__line' }),
          ) : null,
          el(
            'div',
            { role: 'region', 'aria-labelledby': column.title ? column.id : null },
            el('ul', { class: 'header-bk-wem__sublist-content' }, column.links.map((l) => el(
              'li',
              { class: 'header-bk-wem__sublist-item' },
              el('a', {
                href: l.url,
                class: 'header-bk-wem__sublist-link-submenu',
                'data-track': 'true',
                'data-type': 'enlace',
                'data-position': 'cabecera',
                'data-element': l.tracking,
              }, l.text),
            ))),
          ),
        ))),
      ),
    ),
  );
  return li;
}

/** Simple menu: the child pages of the navigation root; the current section is marked active. */
async function renderPages(root) {
  if (!root || !root.startsWith('/')) return [];
  const current = normalizePath(window.location.pathname);
  const pages = childrenOf(await fetchSiteIndex(), root)
    .filter((page) => !page.hideInNav && page.title);
  return pages.map((page) => {
    const active = current === page.path || current.startsWith(`${page.path}/`);
    return el('li', { class: 'header-bk-wem__list-item' }, el('a', {
      href: page.href,
      class: 'header-bk-wem__sublist-link',
      'header-link-submenu-active': active ? 'true' : 'false',
      'aria-current': active ? 'page' : null,
      'data-track': 'true',
      'data-type': 'enlace',
      'data-position': 'cabecera',
      'data-element': tracking(page.title),
    }, arrow(), el('span', {}, page.title)));
  });
}

/* header-navigation.js of cti-commons */

function setSubmenu(header, toggle, open) {
  const item = toggle.closest(ITEM);
  const mobile = open && !DESKTOP.matches;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('header-link-submenu-active', String(open));
  item.querySelector('[data-header-navigation-submenu]').classList.toggle(HIDDEN, !open);
  // Mobile: the open entry takes the whole menu, the others are hidden and the back arrow shows
  item.classList.toggle(ITEM_OPEN, mobile);
  toggle.querySelector('[data-header-navigation-back]').classList.toggle(HIDDEN, !mobile);
  header.querySelector('[data-header-navigation-nav]').classList.toggle(NAV_OPEN, mobile);
  header.querySelectorAll(`[data-header-navigation-nav] ${ITEM}`).forEach((other) => {
    if (other !== item) other.classList.toggle(HIDDEN, mobile);
  });
  header.dispatchEvent(new CustomEvent(`header-navigation:submenu-${open ? 'open' : 'close'}`, {
    bubbles: true, detail: { item },
  }));
}

function closeSubmenus(header, except) {
  header.querySelectorAll("[data-header-navigation-toggle][aria-expanded='true']").forEach((toggle) => {
    if (toggle !== except) setSubmenu(header, toggle, false);
  });
}

function syncShadow(header) {
  const open = header.querySelector("[data-header-navigation-toggle][aria-expanded='true']");
  header.classList.toggle(HEADER_SHADOW, !open);
}

function setMenuOpen(header, open) {
  const burger = header.querySelector('[data-header-navigation-burger]');
  if (!open) {
    closeSubmenus(header);
    syncShadow(header);
  }
  header.querySelector('[data-header-navigation-content]').classList.toggle('header-bk-wem__content--active', open);
  header.querySelector('[data-header-navigation-logo]').classList.toggle('header-bk-wem__logo--active', open);
  header.querySelector('[data-header-navigation-burger-open]').classList.toggle(HIDDEN, open);
  header.querySelector('[data-header-navigation-burger-close]').classList.toggle(HIDDEN, !open);
  header.querySelector('[data-header-navigation-nav]').classList.toggle(HIDDEN, !open);
  BODY_LOCK.forEach((name) => document.body.classList.toggle(name, open));
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('iconburgeractive', String(open));
  header.dispatchEvent(new CustomEvent(`header-navigation:${open ? 'open' : 'close'}`, { bubbles: true }));
}

function bind(header) {
  const burger = header.querySelector('[data-header-navigation-burger]');
  header.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-header-navigation-toggle]');
    if (!toggle || !header.contains(toggle)) return;
    event.preventDefault();
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    closeSubmenus(header, toggle);
    setSubmenu(header, toggle, open);
    syncShadow(header);
  });
  burger?.addEventListener('click', () => setMenuOpen(header, burger.getAttribute('aria-expanded') !== 'true'));
  header.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = header.querySelector("[data-header-navigation-toggle][aria-expanded='true']");
    if (open) {
      closeSubmenus(header);
      syncShadow(header);
      open.focus();
    } else if (burger?.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(header, false);
      burger.focus();
    }
  });
  // Desktop: a click outside the header closes the open dropdown
  document.addEventListener('click', (event) => {
    if (DESKTOP.matches && !header.contains(event.target)) {
      closeSubmenus(header);
      syncShadow(header);
    }
  });
}

export default async function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['item']);
  const value = (name) => cellText(cells[name]);
  const simple = value('menuType') === 'simple';
  const logo = cellImage(cells.logo);
  const logoUrl = cellHref(cells.logoLink);
  const logoAlt = value('logoAlt');
  const luxembourg = oneOf(value('logoFormat'), ['standard', 'luxemburgo'], 'standard') === 'luxemburgo';

  const items = simple
    ? await renderPages(cellHref(cells.navigationRoot))
    : lists.item.map(renderItem).filter(Boolean);

  block.textContent = '';
  if (!logo && !items.length) return;

  let logoLink = null;
  if (logo) {
    const img = el('img', { class: 'w-100 h-100', src: logo });
    img.setAttribute('alt', logoAlt);
    logoLink = el(logoUrl ? 'a' : 'span', {
      href: logoUrl,
      class: 'header-bk-wem__logo-image',
      'aria-label': logoAlt,
      'data-track': 'true',
      'data-type': 'enlace',
      'data-position': 'Cabecera',
      'data-element': 'Logo',
    }, img);
  }
  const header = el(
    'header',
    { class: 'header-bk-wem header-bk-wem--container-mobile header-bk-wem__shadow', 'data-header-navigation': true },
    el(
      'div',
      { class: 'container' },
      el(
        'div',
        { class: 'header-bk-wem__content', 'data-header-navigation-content': true },
        el(
          'div',
          { class: cls('header-bk-wem__logo', luxembourg ? 'header-bk-wem__logo--luxemburgo' : ''), 'data-header-navigation-logo': true },
          logoLink,
          items.length ? el(
            'button',
            {
              type: 'button',
              class: 'header-bk-wem__logo-icon',
              'aria-label': t('Mobile menu'),
              'aria-expanded': 'false',
              iconburgeractive: 'false',
              'data-header-navigation-burger': true,
            },
            el('span', { class: 'icon icon--hamburger-16 icon--48 header-bk-wem__logo-icon-burger', 'aria-hidden': 'true', 'data-header-navigation-burger-open': true }),
            el('span', { class: 'icon icon--close-16 icon--48 d-none header-bk-wem__logo-icon-close', 'aria-hidden': 'true', 'data-header-navigation-burger-close': true }),
          ) : null,
        ),
        el(
          'nav',
          { class: 'header-bk-wem__nav d-none d-xl-flex', 'aria-label': t('Main navigation'), 'data-header-navigation-nav': true },
          el(
            'div',
            { class: 'header-bk-wem__list-content' },
            el('ul', { class: 'header-bk-wem__list-contentul d-lg-block d-xl-flex' }, items),
          ),
        ),
      ),
    ),
  );
  block.append(header);
  bind(header);
}
