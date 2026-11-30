/*
 * Banner imagen de fondo: port of cti-commons/components/banner-imagen-de-fondo (legacy
 * .banner-wide). Fields: appearance, boxPosition, boxWidth, noContainer, spacing, linkStyle,
 * secondaryLinkStyle, id and the embedded atoms (Content Block names): title*, standfirst, image*,
 * primaryLink*, secondaryLink*.
 */
import {
  cellFlag, cellText, cls, el, readBlock,
} from '../../scripts/cti-commons.js';
import { ATOM_FIELDS, atoms, fields } from '../../scripts/cti-atoms.js';

const FIELDS = ['appearance', 'boxPosition', 'boxWidth', 'noContainer', 'spacing', 'linkStyle',
  'secondaryLinkStyle', 'id', 'standfirst', ...ATOM_FIELDS.title(), ...ATOM_FIELDS.image(),
  ...ATOM_FIELDS.link('primaryLink'), ...ATOM_FIELDS.link('secondaryLink')];
const SPACINGS = { large: 'mb-24 mb-sm-64', none: 'mb-0' };

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const a = atoms(fields(cells));
  const alternative = value('appearance') === 'full-img';
  const left = value('boxPosition') === 'left';
  const width = value('boxWidth') === 'wide' ? 'col-12 col-md-8' : 'col-12 col-md-8 col-lg-6 col-xl-5';
  const buttonClass = alternative ? 'button--primary' : 'button--primary button--block-xs';
  const link = (name, style) => (value(style) === 'text-link'
    ? a.link(name, { selectors: 'text-link' }) : a.link(name, { wrapperClass: buttonClass }));
  const title = a.title();
  const standfirst = a.text('standfirst', 'mb-24', true);
  const image = a.image('banner-wide__img');
  const primary = link('primaryLink', 'linkStyle');
  const secondary = link('secondaryLink', 'secondaryLinkStyle');
  block.textContent = '';
  if (!title && !standfirst && !image && !primary && !secondary) return;
  block.append(el(
    'div',
    {
      id: value('id') || null,
      class: cls(
        'banner-wide',
        alternative ? 'banner-wide--alt banner-wide--alt-full-img' : '',
        cellFlag(cells.noContainer) ? '' : 'container',
        SPACINGS[value('spacing')] || 'mb-24 mb-sm-40',
      ),
    },
    image,
    el('div', { class: 'row' }, el('div', { class: 'col-12 col-sm-11' }, el(
      'div',
      { class: `row ${left ? 'justify-content-start' : 'justify-content-end'}` },
      el('div', { class: left ? `offset-md-1 ${width}` : width }, el(
        'div',
        { class: 'banner-wide__content mt-104 mt-sm-0' },
        title,
        standfirst,
        primary || secondary ? el('div', { class: 'content-box__footer mt-8 mt-sm-32' }, primary, secondary) : null,
      )),
    ))),
  ));
}
