/*
 * Agrupación destacados imagen animada: port of cti-commons/components/
 * agrupacion-destacados-imagen-animada (legacy .product-features of the DV Agrupacion Destacados
 * Imagen Animada). Group of the Card pattern (the Destacados Imagen Animada Card blocks after it).
 * Fields: fixedImage, id.
 */
import {
  adoptCards, cellFlag, cellText, el, readBlock,
} from '../../scripts/cti-commons.js';

export default function decorate(block) {
  const { cells } = readBlock(block, ['fixedImage', 'id']);
  const cards = adoptCards(block, 'destacados-imagen-animada-card');
  block.classList.add('panelcontainer');
  block.textContent = '';
  if (!cards.length) return;
  cards.forEach((card) => card.classList.add('col-md-4', 'mb-32'));
  block.append(el(
    'div',
    {
      id: cellText(cells.id) || null,
      class: `product-features mb-24 mb-sm-40${cellFlag(cells.fixedImage) ? ' product-features__img--top' : ''}`,
    },
    el('div', { class: 'row' }, cards),
  ));
}
