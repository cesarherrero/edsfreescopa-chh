/*
 * Destacado Principal: port of cti-commons/components/destacado-principal (legacy .featured-box).
 * Fields: presentation, rotatingText, rotatingMode, rotatingSpeed, color, padding, showClose, id
 * and the embedded atoms title*, image*, primaryLink*, secondaryLink*.
 * Behaviour of destacado-principal.js: close button and rotating text speed.
 */
import {
  cellFlag, cellText, cls, el, readBlock,
} from '../../scripts/cti-commons.js';
import { ATOM_FIELDS, atoms, fields } from '../../scripts/cti-atoms.js';

const FIELDS = ['presentation', 'rotatingText', 'rotatingMode', 'rotatingSpeed', 'color', 'padding', 'showClose',
  'id', ...ATOM_FIELDS.title(), ...ATOM_FIELDS.image(), ...ATOM_FIELDS.link('primaryLink'),
  ...ATOM_FIELDS.link('secondaryLink')];
const IMAGE_PRESENTATIONS = ['image-left', 'image-right', 'image-big', 'image-buttons-bottom'];
const COLORS = ['yellow', 'cyan', 'orange', 'white', 'light-grey'];
const CLOSE = { es: 'Cerrar', pt: 'Fechar', fr: 'Fermer' };

function rotate(text) {
  if (text.classList.contains('text-animated-rotating--once')) return;
  const track = text.querySelector('.text-animated-rotating__track');
  const speed = Number(getComputedStyle(text).getPropertyValue('--rotating-speed')) || 60;
  const distance = text.classList.contains('text-animated-rotating--has-track')
    ? track.scrollWidth / 2 : track.scrollWidth + text.clientWidth;
  track.style.animationDuration = `${distance / speed}s`;
}

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const f = fields(cells);
  const value = (name) => cellText(cells[name]);
  const a = atoms(f);
  const presentation = value('presentation');
  const image = a.image();
  const withImage = !!image && IMAGE_PRESENTATIONS.includes(presentation);
  const big = withImage && presentation === 'image-big';
  const bottom = withImage && presentation === 'image-buttons-bottom';
  const right = withImage && presentation === 'image-right';
  const centered = presentation === 'centered';
  const stickyDesktop = ['sticky-desktop', 'sticky-all'].includes(presentation);
  const stickyMobile = presentation === 'sticky-all';
  const rotating = presentation === 'rotating' && value('rotatingText');
  const mode = ['loop', 'no-infinite'].includes(value('rotatingMode')) ? value('rotatingMode') : 'once';
  const speed = ['xslow', 'slow', 'fast', 'xfast'].includes(value('rotatingSpeed')) ? value('rotatingSpeed') : 'normal';
  const color = COLORS.includes(value('color')) ? value('color') : '';
  const onAccent = ['yellow', 'cyan', 'orange'].includes(color);
  const title = a.title('featured-box__title');
  const primary = a.link('primaryLink', { wrapperClass: onAccent ? 'featured-box__link button--on-accent' : 'featured-box__link button--primary' });
  const secondary = a.link('secondaryLink', { wrapperClass: 'featured-box__link button--secondary' });
  block.textContent = '';
  if (!title && !withImage && !primary && !secondary && !rotating) return;

  const close = cellFlag(cells.showClose) ? el(
    'button',
    {
      type: 'button', class: 'featured-box__close-button btn btn--dark', 'aria-label': CLOSE[document.documentElement.lang.substring(0, 2)] || 'Close', 'data-destacado-principal-close': true,
    },
    el('span', { class: 'icon icon--close-16', 'aria-hidden': 'true' }),
  ) : null;
  const rotatingText = rotating ? el(
    'div',
    {
      class: `text-animated-rotating text-animated-rotating--${mode === 'loop' ? 'has-track' : mode} text-animated-rotating--${speed}`,
      'data-destacado-principal-rotating': true,
    },
    el('div', { class: 'text-animated-rotating__container' }, el(
      'div',
      { class: 'text-animated-rotating__track' },
      el('span', { class: 'text-animated-rotating__item' }, value('rotatingText')),
      mode === 'loop' ? el('span', { class: 'text-animated-rotating__item', 'aria-hidden': 'true' }, value('rotatingText')) : null,
    )),
  ) : null;
  const root = el(
    'div',
    {
      id: value('id') || null,
      class: cls(
        'featured-box destacado-principal',
        color ? `featured-box--${color}` : '',
        withImage ? 'featured-box--alt d-flex' : '',
        big ? 'featured-box--big' : '',
        bottom ? 'featured-box--img--btn-bottom' : '',
        right ? 'flex-row-reverse' : '',
        centered ? 'featured-box--centered' : '',
        stickyDesktop ? 'featured-box--sticky' : '',
        stickyMobile ? 'featured-box_sticky featured-box--sticky-mobile' : '',
        stickyDesktop || stickyMobile ? '' : 'mb-24 mb-sm-40',
        cellFlag(cells.padding) ? 'p-24' : '',
      ),
    },
    close,
    withImage ? el('div', { class: 'featured-box__img' }, image) : null,
    el(
      'div',
      { class: cls(withImage ? 'featured-box__container' : 'container no-padding no-padding-xs', centered ? 'container' : '') },
      el(
        'div',
        { class: 'd-flex align-items-center justify-content-between d-xs-block' },
        title,
        el('div', { class: 'd-flex align-items-center d-xs-block' }, primary, secondary),
      ),
      rotatingText,
    ),
  );
  close?.addEventListener('click', () => root.remove());
  block.append(root);
  if (rotatingText) requestAnimationFrame(() => rotate(rotatingText));
}
