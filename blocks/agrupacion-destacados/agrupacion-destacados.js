/*
 * Agrupacion destacados: port of cti-commons/components/agrupacion-destacados (legacy
 * .product-features, DV Agrupacion Destacados Una / Dos / Tres Columnas). Group of the Card
 * pattern: its cards are the Destacados Card blocks that follow it. Fields: columns, id.
 */
import {
  adoptCards, cellText, el, readBlock,
} from '../../scripts/cti-commons.js';

const COLUMN_CLASSES = { 1: 'col-12 mb-40', 2: 'col-12 col-md-6 mb-40', 3: 'col-12 col-md-4 mb-40' };

export default function decorate(block) {
  const { cells } = readBlock(block, ['columns', 'id']);
  const columns = cellText(cells.columns) || '3';
  const cards = adoptCards(block, 'destacados-card');
  block.classList.add('panelcontainer');
  block.textContent = '';
  if (!cards.length) return;
  cards.forEach((card) => card.classList.add(...(COLUMN_CLASSES[columns] || COLUMN_CLASSES[3]).split(' ')));
  block.append(el(
    'div',
    { id: cellText(cells.id) || null, class: 'product-features mb-24 mb-sm-40', 'data-elements': columns },
    el('div', { class: 'row equal-size' }, cards),
  ));
}
