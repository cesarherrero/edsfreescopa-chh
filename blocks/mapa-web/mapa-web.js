/*
 * Mapa Web: port of cti-commons/components/mapa-web (legacy .mapa-web). Fields: mode
 * (manual/dynamic), titleLevel, titleSize, columns, id. Manual sections: "section | title |
 * lineColor | subsections" rows, the subsections a rich text where a paragraph (link or plain
 * title) opens a subsection and the list below it holds its links. Dynamic sections: "pages | title
 * | lineColor | parent page | levels | extra pages" rows, read from the query index of the site
 * (child pages without hide-in-nav, as PageFilter).
 */
import {
  cellHref, cellText, childrenOf, el, fetchSiteIndex, normalizePath, readBlock, resolveLink,
  tracking,
} from '../../scripts/cti-commons.js';
import { titleTemplate } from '../../scripts/cti-atoms.js';

const FIELDS = ['mode', 'titleLevel', 'titleSize', 'columns', 'id'];
const LINE_COLORS = ['cyan', 'yellow', 'gray-business', 'gray-dark', 'bkj-yellow', 'bkj-turquoise', 'bkj-blue',
  'ca-grey-input', 'bki-green', 'bki-orange', 'green', 'ca-grey-dark'];
const SIZES = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
// columns of the decorated Mapa Web blocks (their rows are gone)
const mapColumns = new WeakMap();

const columnsOf = (value) => (/^[1-4]$/.test(value) ? Number(value) : 1);

function titleClass(color) {
  if (color === 'gray-mute') return 'section-heading_second mb-24 section-heading_gray_mute';
  return LINE_COLORS.includes(color) ? `section-heading_second mb-24 section-heading_second_${color}` : 'section-heading_second mb-24';
}

function listLinks(list) {
  return [...(list?.querySelectorAll(':scope > li') || [])].map((li) => {
    const a = li.querySelector('a[href]');
    const url = a ? resolveLink(a.getAttribute('href')) : null;
    // a link whose text is its own URL has no text: the page title is used, as Links.pageTitle
    const text = li.textContent.trim();
    return { text: text === a?.getAttribute('href') || text === url ? '' : text, url };
  }).filter((link) => link.text || link.url);
}

/** Links and subsections without text take the title of their page (query index). */
async function fillTitles(sections) {
  const all = sections.flatMap((s) => s.groups.flatMap((g) => [g, ...g.links]));
  if (!all.some((item) => item.url && !(item.text ?? item.title))) return;
  const titles = new Map((await fetchSiteIndex()).map((row) => [row.path, row.title]));
  sections.forEach((s) => s.groups.forEach((g) => {
    if (!g.title && g.url) g.title = titles.get(normalizePath(g.url)) || null;
    g.links = g.links.map((l) => ({ ...l, text: l.text || titles.get(normalizePath(l.url)) || '' }))
      .filter((l) => l.text);
  }));
}

/** Manual subsections from the rich text cell. */
function readGroups(cell) {
  const groups = [];
  [...(cell?.children || [])].forEach((child) => {
    if (/^(UL|OL)$/.test(child.tagName)) {
      const current = groups[groups.length - 1];
      if (current && !current.links.length) current.links = listLinks(child);
      else groups.push({ title: null, url: null, links: listLinks(child) });
    } else if (child.textContent.trim()) {
      const a = child.querySelector('a[href]');
      const url = a ? resolveLink(a.getAttribute('href')) : null;
      const title = child.textContent.trim();
      groups.push({ title: title === a?.getAttribute('href') || title === url ? null : title, url, links: [] });
    }
  });
  return groups.filter((group) => group.title || group.url || group.links.length);
}

async function readPages(rows) {
  const index = await fetchSiteIndex();
  const visible = (parent) => childrenOf(index, parent).filter((page) => !page.hideInNav);
  const toLink = (page) => ({ text: page.title || page.path.split('/').pop(), url: page.href });
  return rows.map(([title, color, parentCell, levelsCell, extrasCell]) => {
    const parent = cellHref(parentCell);
    const extras = listLinks(extrasCell?.querySelector('ul, ol'));
    const groups = [];
    if (cellText(levelsCell) === '2') {
      if (parent) {
        visible(parent).forEach((page) => groups.push({
          title: toLink(page).text, url: page.href, links: visible(page.path).map(toLink),
        }));
      }
      if (extras.length) groups.push({ title: null, url: null, links: extras });
    } else {
      const links = [...(parent ? visible(parent).map(toLink) : []), ...extras];
      if (links.length) groups.push({ title: null, url: null, links });
    }
    return { title: cellText(title), titleClass: titleClass(cellText(color)), groups };
  }).filter((section) => section.groups.length);
}

function renderSection(section, titleLevel, titleSize) {
  return [
    section.title ? titleTemplate({
      title: section.title, titleLevel, titleSize, showLine: true, cssClass: section.titleClass,
    }) : null,
    section.groups.map((group) => [
      group.url && group.title ? el('a', {
        href: group.url,
        class: 'text-link text-link--black',
        'data-track': 'true',
        'data-type': 'enlace',
        'data-position': tracking(group.title),
        'data-element': tracking(group.title),
      }, group.title) : null,
      !group.url && group.title ? el('span', { class: 'mapa-web__title' }, group.title) : null,
      group.links.length ? el('ul', { class: 'list_text' }, group.links.map((link) => el('li', {}, link.url ? el('a', {
        href: link.url,
        'data-track': 'true',
        'data-type': 'enlace',
        'data-element': tracking(link.text),
        class: 'text-link text-link--black',
      }, link.text) : link.text))) : null,
    ]),
  ];
}

/** MapaWeb#readRun: Mapa Web blocks of one column placed one after the other share a row. */
function rowPosition(block) {
  const run = [];
  let start = block.parentElement;
  const isMap = (wrapper) => wrapper?.classList.contains('mapa-web-wrapper');
  const columnsOfWrapper = (wrapper) => {
    const map = wrapper.querySelector(':scope > .mapa-web');
    return mapColumns.get(map) || columnsOf(cellText(readBlock(map, ['columns']).cells.columns));
  };
  const previousMap = () => isMap(start.previousElementSibling)
    && columnsOfWrapper(start.previousElementSibling) === 1;
  while (previousMap()) {
    start = start.previousElementSibling;
  }
  for (let wrapper = start; isMap(wrapper) && columnsOfWrapper(wrapper) === 1;
    wrapper = wrapper.nextElementSibling) run.push(wrapper);
  const index = run.indexOf(block.parentElement);
  return { size: Math.min(run.length, 4), index };
}

export default async function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['section', 'pages']);
  const value = (name) => cellText(cells[name]);
  const columns = columnsOf(value('columns'));
  const position = columns === 1 ? rowPosition(block) : { size: 1, index: 0 };
  mapColumns.set(block, columns);
  const sections = value('mode') === 'dynamic'
    ? await readPages(lists.pages)
    : lists.section.map(([title, color, groupsCell]) => ({
      title: cellText(title),
      titleClass: titleClass(cellText(color)),
      groups: readGroups(groupsCell),
    })).filter((section) => section.title || section.groups.length);
  await fillTitles(sections);
  block.textContent = '';
  if (!sections.length) return;

  const titleLevel = /^[1-6]$/.test(value('titleLevel')) ? value('titleLevel') : '2';
  const titleSize = SIZES.includes(value('titleSize')) ? value('titleSize') : null;
  const columnClass = columns === 1 ? null : `col-12 col-md-${12 / columns}`;
  const size = Math.max(position.size, 1);
  block.append(el(
    'div',
    {
      id: value('id') || null,
      class: `mapa-web mapa-web--row-${size} ${position.index % 2 === 0 ? 'mapa-web--row-start-md' : ''} ${position.index % size === 0 ? 'mapa-web--row-start-lg' : ''} mb-24 mb-24 mb-sm-40`.replace(/\s+/g, ' '),
    },
    columnClass
      ? el('div', { class: 'row' }, sections.map((section) => el('div', { class: columnClass }, renderSection(section, titleLevel, titleSize))))
      : sections.map((section) => renderSection(section, titleLevel, titleSize)),
  ));
}
