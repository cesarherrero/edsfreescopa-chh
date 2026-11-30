/*
 * Accordion: port of cti-commons/components/accordion (proxy of Core Accordion v1, FAQs of
 * bankinter.lu) with the Core markup and behaviour and the "show more" style (accordion.js of
 * cti-commons, 10 items at a time). Rows: "field | value" (singleExpansion, expandedItems,
 * headingElement, showMore, id) and one "title | content" row per item (the panel content is the
 * Text component of the AEM panel container).
 */
import {
  cellFlag, cellText, el, readBlock,
} from '../../scripts/cti-commons.js';
import { richContent } from '../../scripts/cti-atoms.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

const FIELDS = ['singleExpansion', 'expandedItems', 'headingElement', 'showMore', 'id'];
const STEP = 10;
const LABELS = {
  es: { long: 'Ver más preguntas frecuentes', short: 'Ver más' },
  en: { long: 'See more frequently asked questions', short: 'See more' },
  pt: { long: 'Ver mais perguntas frequentes', short: 'Ver mais' },
};

let count = 0;

function setExpanded(item, expanded) {
  const button = item.querySelector('.cmp-accordion__button');
  const panel = item.querySelector('.cmp-accordion__panel');
  item.toggleAttribute('data-cmp-expanded', expanded);
  button.classList.toggle('cmp-accordion__button--expanded', expanded);
  button.setAttribute('aria-expanded', String(expanded));
  panel.classList.toggle('cmp-accordion__panel--expanded', expanded);
  panel.classList.toggle('cmp-accordion__panel--hidden', !expanded);
  panel.setAttribute('aria-hidden', String(!expanded));
}

/** accordion.js of cti-commons: the items after the tenth one are shown 10 at a time. */
function showMore(accordion, items) {
  if (items.length <= STEP) return;
  items.slice(STEP).forEach((item) => { item.hidden = true; });
  const labels = LABELS[document.documentElement.lang.substring(0, 2)] || LABELS.en;
  const more = el('div', { class: 'accordion__more result-box--show-all text-center' }, el(
    'button',
    {
      type: 'button', class: 'btn btn--primary btn--block-xs', 'data-track': 'true', 'data-type': 'enlace', 'data-position': '', 'data-element': labels.long,
    },
    el('span', { class: 'accordion__more-label--long' }, labels.long),
    el('span', { class: 'accordion__more-label--short' }, labels.short),
    el('span', { class: 'icon icon--arrow-down-16', 'aria-hidden': 'true' }),
  ));
  accordion.append(more);
  more.querySelector('button').addEventListener('click', () => {
    items.filter((item) => item.hidden).slice(0, STEP).forEach((item) => { item.hidden = false; });
    accordion.dispatchEvent(new CustomEvent('accordion:show-more', { bubbles: true }));
    if (!items.some((item) => item.hidden)) more.remove();
  });
}

/** Text components of a panel: a horizontal rule in the content separates them. */
function panelTexts(content) {
  const texts = [document.createDocumentFragment()];
  [...(content?.childNodes || [])].forEach((node) => {
    if (node.nodeName === 'HR') texts.push(document.createDocumentFragment());
    else texts[texts.length - 1].append(node);
  });
  return texts.filter((text) => text.textContent.trim() || text.querySelector?.('img'))
    .map((text) => el('div', { class: 'text aem-GridColumn aem-GridColumn--default--12' }, el('div', { class: 'cmp-text' }, text)));
}

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const rows = [...block.children].filter((row) => row.children.length >= 2
    && !FIELDS.map((f) => f.toLowerCase()).includes(cellText(row.children[0]).toLowerCase()));
  count += 1;
  const id = value('id') || `accordion-${count}`;
  const heading = /^h[2-6]$/.test(value('headingElement')) ? value('headingElement') : 'h3';
  const single = cellFlag(cells.singleExpansion);
  const expanded = value('expandedItems').split(',').map((n) => Number.parseInt(n, 10)).filter(Boolean);

  const items = rows.map((row, index) => {
    const [titleCell, contentCell] = [...row.children].slice(-2);
    const itemId = `${id}-item-${index + 1}`;
    const content = richContent(contentCell);
    const item = el(
      'div',
      { class: 'cmp-accordion__item', 'data-cmp-hook-accordion': 'item', id: itemId },
      el(heading, { class: 'cmp-accordion__header' }, el(
        'button',
        {
          id: `${itemId}-button`, class: 'cmp-accordion__button', type: 'button', 'aria-controls': `${itemId}-panel`, 'data-cmp-hook-accordion': 'button',
        },
        el('span', { class: 'cmp-accordion__title' }, cellText(titleCell)),
        el('span', { class: 'cmp-accordion__icon' }),
      )),
      el(
        'div',
        {
          'data-cmp-hook-accordion': 'panel', id: `${itemId}-panel`, class: 'cmp-accordion__panel cmp-accordion__panel--hidden', role: 'region', 'aria-labelledby': `${itemId}-button`,
        },
        el('div', { class: 'container responsivegrid' }, el('div', { class: 'cmp-container' }, el(
          'div',
          { class: 'aem-Grid aem-Grid--12 aem-Grid--default--12' },
          panelTexts(content),
        ))),
      ),
    );
    moveInstrumentation(row, item);
    setExpanded(item, expanded.includes(index + 1));
    return item;
  });

  const accordion = el('div', { id, class: 'cmp-accordion', 'data-cmp-is': 'accordion' }, items);
  accordion.addEventListener('click', (event) => {
    const button = event.target.closest('.cmp-accordion__button');
    if (!button || !accordion.contains(button)) return;
    const item = button.closest('.cmp-accordion__item');
    const open = !item.hasAttribute('data-cmp-expanded');
    if (single && open) items.forEach((other) => other !== item && setExpanded(other, false));
    setExpanded(item, open);
  });
  accordion.addEventListener('keydown', (event) => {
    const buttons = items.filter((item) => !item.hidden).map((item) => item.querySelector('.cmp-accordion__button'));
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    const target = {
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(target, buttons.length - 1))].focus();
  });
  if (cellFlag(cells.showMore)) block.classList.add('accordion--show-more');
  block.classList.add('panelcontainer');
  block.replaceChildren(accordion);
  if (cellFlag(cells.showMore)) showMore(accordion, items);
}
