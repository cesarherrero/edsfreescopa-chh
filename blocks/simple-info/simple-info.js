/*
 * Simple Info: port of cti-commons/components/simple-info (legacy .simple-info, DV Simple Info
 * Una/Dos Columnas). Group of the Card pattern: its cards are the Simple Info Card blocks that
 * follow it in the section. Fields: columns, titleLevel, titleSize, margin, greyBand,
 * alignWithIcon, equalSize, id. equalSize: simple-info.js of cti-commons.
 */
import {
  adoptCards, cellFlag, cellText, cls, el, readBlock, setGroupConfig,
} from '../../scripts/cti-commons.js';
import { cardModel } from '../simple-info-card/simple-info-card.js';

const FIELDS = ['columns', 'titleLevel', 'titleSize', 'margin', 'greyBand', 'alignWithIcon', 'equalSize', 'id'];
const CARD_LAYOUT = 'd-flex icon-hover-lift__container flex-column justify-content-between';
const CARD_MARGIN = 'mb-40 mb-mt-64';
const MARGINS = {
  64: 'margin-bottom_64 margin-bottom_40-xs', 40: 'margin-bottom_40', 32: 'margin-bottom_32', 0: 'mb-0',
};
const EQUAL_SIZE_CHILDREN = ['.simple-info__title', '.simple-info__title + p'];
const IS_UE = /\.(stage-ue|ue)\.da\.live$/.test(window.location.hostname);

const number = (value, min, max, fallback) => {
  const n = /^\d$/.test(value) ? Number(value) : NaN;
  return n >= min && n <= max ? n : fallback;
};

function columnClass(count, index) {
  if (count === 1) return 'col-12';
  if (count === 3) return 'col-12 col-md-4';
  return index % 2 === 0 ? 'col-12 col-md-5' : 'col-12 col-md-5 offset-md-1';
}

/** bkjs.commons.equalSize of the legacy, from 576px. */
function equalSize(root) {
  EQUAL_SIZE_CHILDREN.forEach((selector) => {
    const children = [...root.querySelectorAll(selector)];
    children.forEach((child) => { child.style.height = ''; });
    if (window.innerWidth < 576) return;
    const max = Math.max(0, ...children.map((child) => child.getBoundingClientRect().height));
    children.forEach((child) => { child.style.height = `${max}px`; });
  });
}

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const columns = number(value('columns'), 1, 3, 2);
  setGroupConfig(block, {
    columns,
    titleLevel: number(value('titleLevel'), 1, 6, 3),
    titleSize: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(value('titleSize')) ? value('titleSize') : 'h4',
  });
  const cards = adoptCards(block, 'simple-info-card')
    .map((card) => ({ card, model: cardModel(card) }))
    .filter(({ model }) => !model.empty || IS_UE);
  const greyBand = cellFlag(cells.greyBand);
  const equal = cellFlag(cells.equalSize);
  block.textContent = '';
  if (!cards.length) return;

  cards.forEach(({ card, model }, index) => {
    const last = index === cards.length - 1;
    card.classList.add(...cls(
      columnClass(columns, index),
      CARD_LAYOUT,
      columns !== 1 || !last ? CARD_MARGIN : '',
      model.color ? `simple-info_${model.color}` : '',
    ).split(' '));
  });
  const root = el(
    'div',
    {
      id: value('id'),
      class: cls(
        cellFlag(cells.alignWithIcon) ? 'simple-info simple-info--alt' : '',
        greyBand ? 'container' : '',
        equal ? 'equal-size' : '',
        MARGINS[value('margin')] || 'mb-64 mb-sm-104',
      ),
      'data-simple-info': true,
      'data-simple-info-equal-size': equal || null,
    },
    el('div', { class: 'row' }, cards.map(({ card }) => card)),
  );
  block.append(greyBand ? el('div', { class: 'background-color--second-grey egualizer-padding__64' }, root) : root);

  if (equal) {
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => equalSize(root), 150);
    };
    window.addEventListener('resize', schedule);
    // the cards are decorated after the group, and web fonts change the heights once loaded
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    document.fonts?.ready.then(schedule);
  }
}
