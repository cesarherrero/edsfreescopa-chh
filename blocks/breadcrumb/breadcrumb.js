/*
 * Breadcrumb: port of cti-commons/components/breadcrumb (Core v3 markup, legacy look of
 * .breadcrumbs-public). AEM builds it from the page and its ancestors from the language root
 * (startLevel 3 in bankinter.lu, hidden pages included); here the ancestors come from the query
 * index of the site. Rendered by the header when the page metadata "breadcrumbs" is true, as the
 * breadcrumb experience fragment of AEM; styles of the AEM policy with "breadcrumb-style"
 * (slash, section-title, dark).
 */
import { getMetadata } from '../../scripts/aem.js';
import {
  currentPageTitle, el, fetchSiteIndex, getLanguageRoot, normalizePath, oneOf,
} from '../../scripts/cti-commons.js';

const STYLES = ['slash', 'section-title', 'dark'];

/** Ancestors of the page from the language root, with their navigation title (or title). */
async function trail() {
  const current = normalizePath(window.location.pathname);
  const root = getLanguageRoot(current);
  if (!root) return [];
  const rows = new Map((await fetchSiteIndex()).map((row) => [row.path, row]));
  const items = [];
  const segments = current.substring(root.length).split('/').filter(Boolean);
  [root, ...segments.map((_, i) => `${root}/${segments.slice(0, i + 1).join('/')}`)].forEach((path) => {
    const row = rows.get(path);
    if (path === current) items.push({ title: currentPageTitle(), active: true });
    else if (row?.title) items.push({ href: row.href, title: row.title });
  });
  return items;
}

export default async function decorate(block) {
  const style = oneOf(getMetadata('breadcrumb-style'), STYLES, '');
  if (style) block.classList.add(`breadcrumb--${style}`);
  const items = await trail();
  block.textContent = '';
  if (!items.length) return;
  const parent = items.length > 1 ? items[items.length - 2] : null;
  block.append(el(
    'div',
    { class: 'container' },
    style === 'section-title' && parent ? el('p', { class: 'cmp-breadcrumb__section-title' }, parent.title) : null,
    el(
      'nav',
      { class: 'cmp-breadcrumb', 'aria-label': 'Breadcrumb', role: 'navigation' },
      el(
        'ol',
        { class: 'cmp-breadcrumb__list', itemscope: true, itemtype: 'http://schema.org/BreadcrumbList' },
        items.map((item, i) => el(
          'li',
          {
            class: `cmp-breadcrumb__item${item.active ? ' cmp-breadcrumb__item--active' : ''}`,
            'aria-current': item.active ? 'page' : null,
            itemprop: 'itemListElement',
            itemscope: true,
            itemtype: 'http://schema.org/ListItem',
          },
          item.active
            ? el('span', { itemprop: 'name' }, item.title)
            : el('a', { class: 'cmp-breadcrumb__item-link', itemprop: 'item', href: item.href }, el('span', { itemprop: 'name' }, item.title)),
          el('meta', { itemprop: 'position', content: String(i + 1) }),
        )),
      ),
    ),
  ));
}
