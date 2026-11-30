/*
 * Lista de Colores Numerada: port of cti-commons/components/lista-colores-numerada (legacy
 * .list--ordered-box). Fields: layout (single/columns), title, titleColor, titleSpacing,
 * titleLevel,
 * titleSize, list1Title, list1Color, list2Title, list2Color, width, spacing, itemTitleLevel,
 * itemTitleSize, id; items as "list1 | title | text" and "list2 | title | text" rows.
 */
import { cellText, el, readBlock } from '../../scripts/cti-commons.js';
import { richContent, titleTemplate } from '../../scripts/cti-atoms.js';

const FIELDS = ['layout', 'title', 'titleColor', 'titleSpacing', 'titleLevel', 'titleSize', 'list1Title',
  'list1Color', 'list2Title', 'list2Color', 'width', 'spacing', 'itemTitleLevel', 'itemTitleSize', 'id'];
const COLORS = ['cyan', 'yellow', 'ca-grey-dark', 'ca-grey-input', 'bkj-turquoise', 'bki-green', 'bki-orange'];
const TITLE_COLORS = ['cyan', 'yellow', 'gray-business'];
const TITLE_SPACINGS = ['mb-24 mb-sm-40', 'margin-bottom_32 margin-bottom_32-xs', 'margin-bottom_40',
  'margin-bottom_64 margin-bottom_32-xs'];
const SPACINGS = ['margin-bottom_64 margin-bottom_40-xs', 'margin-bottom_40', 'mb-24 mb-sm-40', 'mb-0'];
const SIZES = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const level = (value, fallback) => (/^[1-6]$/.test(value) ? Number(value) : fallback);
const allowed = (value, values) => (values.includes(value) ? value : values[0]);

export default function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['list1', 'list2']);
  const value = (name) => cellText(cells[name]);
  const columns = value('layout') === 'columns';
  const numbered = (columns ? [1, 2] : [1]).map((n) => ({
    title: columns ? value(`list${n}Title`) : '',
    color: COLORS.includes(value(`list${n}Color`)) ? value(`list${n}Color`) : 'cyan',
    items: lists[`list${n}`].map(([title, text]) => ({ title: cellText(title), text: richContent(text) }))
      .filter((item) => item.title || item.text),
  })).filter((list) => list.items.length);
  block.textContent = '';
  if (!numbered.length) return;

  const titleLevel = level(value('titleLevel'), 2);
  const defaultWidth = columns ? '6' : '12';
  const width = ['6', '8', '10', '12'].includes(value('width')) ? value('width') : defaultWidth;
  const columnClass = width === '12' ? 'col-12' : `col-12 col-md-${width}`;
  const itemTag = `h${level(value('itemTitleLevel'), 3)}`;
  const itemSize = value('itemTitleSize') || 'h4';
  const title = columns ? null : value('title');
  if (title) {
    block.append(el('div', { class: 'row' }, titleTemplate({
      title,
      titleLevel,
      titleSize: SIZES.includes(value('titleSize')) ? value('titleSize') : null,
      showLine: true,
      cssClass: `${TITLE_COLORS.includes(value('titleColor')) ? `section-heading--${value('titleColor')} ` : ''}${allowed(value('titleSpacing'), TITLE_SPACINGS)} col-12`,
    })));
  }
  block.append(el(
    'div',
    { id: value('id') || null, class: allowed(value('spacing'), SPACINGS) },
    el('div', { class: 'row' }, numbered.map((list) => el(
      'div',
      { class: columnClass },
      list.title ? el(
        'div',
        { class: `section-heading mb-40 section-heading--${list.color}` },
        el(`h${titleLevel}`, {}, list.title),
        el('div', { class: 'section-heading__line', 'aria-hidden': 'true' }),
      ) : null,
      el('ul', { class: `list list--ordered list--ordered-box list--ordered-box-${list.color}` }, list.items.map((item) => el(
        'li',
        { class: 'list__item list__item--col' },
        item.title ? el(itemTag, { class: `${itemSize} mb-16` }, item.title) : null,
        item.text,
      ))),
    ))),
  ));
}
