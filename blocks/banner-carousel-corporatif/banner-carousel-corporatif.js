/*
 * Banner carousel corporatif: port of cti-commons/components/banner-carousel-corporatif (legacy
 * .content-block--corporate + .carusel-corporate, home of bankinter.lu). Fields: id and the fixed
 * atoms title*, standfirst, text, button*; one "slide | image | alt" row per slide (the Image
 * components of the AEM carousel). Behaviour of banner-carousel-corporatif.js.
 */
import { cellText, el, readBlock } from '../../scripts/cti-commons.js';
import {
  ATOM_FIELDS, atoms, fields, imageSource, imageTemplate,
} from '../../scripts/cti-atoms.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

const FIELDS = ['id', 'standfirst', 'text', ...ATOM_FIELDS.title(), ...ATOM_FIELDS.link('button')];
const LABELS = {
  es: ['Anterior', 'Siguiente'], pt: ['Anterior', 'Seguinte'], fr: ['Précédent', 'Suivant'],
};

function setup(container, slides) {
  const [previous, next] = container.querySelectorAll('.prev, .next');
  let active = 0;
  const show = (index) => {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.style.display = i === active ? 'block' : 'none';
      slide.setAttribute('aria-hidden', i === active ? 'false' : 'true');
    });
    container.dispatchEvent(new CustomEvent('banner-carousel-corporatif:change', { bubbles: true, detail: { index: active } }));
  };
  previous.addEventListener('click', () => show(active - 1));
  next.addEventListener('click', () => show(active + 1));
  show(0);
}

export default function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['slide']);
  const a = atoms(fields(cells));
  const slides = lists.slide.map(([imageCell, altCell]) => {
    const source = imageSource(imageCell);
    if (!source) return null;
    const slide = el(
      'div',
      { class: 'carusel-corporate__slide fade', 'data-banner-carousel-corporatif-slide': true },
      el('div', { class: 'image' }, imageTemplate(source, { alt: cellText(altCell), lazy: true })),
    );
    moveInstrumentation(imageCell.parentElement, slide);
    return slide;
  }).filter(Boolean);
  const carousel = slides.length > 1;
  block.classList.add('carousel', 'panelcontainer');
  const [previousLabel, nextLabel] = LABELS[document.documentElement.lang.substring(0, 2)] || ['Previous', 'Next'];
  const container = slides.length ? el(
    'div',
    { class: 'carusel-corporate__container', 'data-banner-carousel-corporatif': carousel },
    slides,
    carousel ? [
      el('button', {
        type: 'button', class: 'prev', 'data-banner-carousel-corporatif-previous': true, 'aria-label': previousLabel,
      }, el('span', { class: 'icon icon--arrow-left-2-16 icon--24', 'aria-hidden': 'true' })),
      el('button', {
        type: 'button', class: 'next', 'data-banner-carousel-corporatif-next': true, 'aria-label': nextLabel,
      }, el('span', { class: 'icon icon--arrow-right-2-16 icon--24', 'aria-hidden': 'true' })),
    ] : null,
  ) : null;
  block.replaceChildren(el(
    'div',
    { id: cellText(cells.id) || null, class: 'content-block content-block--corporate row mt-24 mt-sm-40 margin-bottom_104 margin-bottom_40-xs' },
    el('div', { class: 'col-12 col-md-6 col-xl-5 d-flex flex-column justify-content-start mb-64 mb-sm-0 order-2 order-sm-1' }, el(
      'div',
      { class: 'content-block__text' },
      a.title(),
      a.text('standfirst', 'content-block__paragraph mb-24'),
      a.text('text', 'content-block__list'),
      a.link('button', { wrapperClass: 'content-block__actions button--primary' }),
    )),
    container ? el('div', { class: 'col-12 col-md-6 offset-xl-1 order-1 order-sm-2 mb-64 mb-sm-0' }, container) : null,
  ));
  if (carousel) setup(container, slides);
}
