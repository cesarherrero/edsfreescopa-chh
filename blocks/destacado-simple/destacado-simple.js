/*
 * Destacado Simple: port of cti-commons/components/destacado-simple (text-only DVs: Destacado
 * simple, legacy .featured-box, and Banner quote, legacy .banner-quote). Fields: title,
 * titleLevel, titleSize, descriptor, standfirst, description, icon, link, type (box/quote), color,
 * id. The whole box can link to a page (destacado-simple.js).
 */
import {
  cellHref, cellText, cls, el, readBlock,
} from '../../scripts/cti-commons.js';
import { richContent, textTemplate, titleTemplate } from '../../scripts/cti-atoms.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

const FIELDS = ['title', 'titleLevel', 'titleSize', 'descriptor', 'standfirst', 'description', 'icon', 'link',
  'type', 'color', 'id'];

function box(m) {
  const hasIcon = !!m.icon;
  const title = (cssClass) => titleTemplate({ ...m.titleParams, cssClass });
  const standfirst = () => textTemplate(richContent(m.cells.standfirst), { cssClass: 'destacado-simple__standfirst' });
  const root = el(
    'div',
    {
      id: m.id,
      class: cls(
        hasIcon ? 'featured-box featured-box--white' : 'featured-box featured-box_large d-flex align-items-center',
        m.color && !hasIcon ? `featured-box--${m.color}` : '',
        'mb-24 mb-sm-40',
        m.link ? 'cursor-pointer' : '',
      ),
      'data-destacado-simple-link': m.link,
    },
    hasIcon ? el('div', { class: 'featured-box__container' }, el(
      'div',
      { class: 'row' },
      el('div', { class: 'col-12 col-md-4' }, el(
        'div',
        { class: cls('content-icon', m.color ? `content-icon--${m.color}` : '') },
        el('span', { class: `icon icon--${m.icon} icon--48`, 'aria-hidden': 'true' }),
      )),
      el('div', { class: 'col-12 col-md-8' }, title('mb-24 mb-sm-16'), standfirst()),
    )) : el('div', { class: 'container no-padding no-padding-xs' }, el('div', {}, el(
      'div',
      { class: 'row' },
      el('div', { class: 'col-12 col-md-4' }, title('mb-32 mb-sm-0')),
      el('div', { class: 'col-12 col-md-8' }, standfirst()),
    ))),
  );
  if (m.link) {
    root.addEventListener('click', (event) => {
      if (!event.target.closest('a, button')) window.location.href = m.link;
    });
  }
  return root;
}

function quote(m) {
  const standfirst = richContent(m.cells.standfirst);
  const description = richContent(m.cells.description);
  return el(
    'div',
    { id: m.id, class: 'banner-quote row margin-top_32' },
    el('div', { class: 'col-12 col-md-6 col-lg-7 col-xl-8 d-flex flex-column justify-content-between' }, el(
      'div',
      { class: 'banner-quote__text mb-64 mb-sm-0' },
      titleTemplate(m.titleParams),
    )),
    el(
      'div',
      { class: 'banner-quote__right-side col-12 col-md-6 col-lg-5 col-xl-4 d-flex justify-content-end mt-16 mt-sm-0' },
      el(
        'div',
        { class: 'banner-quote__features' },
        standfirst ? el('div', {}, standfirst) : null,
        description ? el('div', { class: 'featured' }, el('hr'), description) : null,
      ),
      el(
        'div',
        { class: cls('banner-quote__square', m.color ? `banner-quote__square--${m.color}` : '') },
        el('span', { 'aria-hidden': 'true', class: 'icon icon--quotes-16 icon--24' }),
      ),
    ),
  );
}

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const m = {
    cells,
    id: value('id') || null,
    icon: value('icon') || null,
    color: value('color') || null,
    link: cellHref(cells.link),
    titleParams: {
      title: richContent(cells.title, true),
      titleLevel: value('titleLevel'),
      titleSize: value('titleSize'),
      descriptor: value('descriptor'),
      descriptorLevel: 'p',
    },
  };
  const hasContent = value('title') || value('descriptor') || value('standfirst') || value('description') || m.icon;
  const root = hasContent ? (value('type') === 'quote' ? quote : box)(m) : null;
  if (root && cells.title) moveInstrumentation(cells.title, root);
  block.replaceChildren(...(root ? [root] : []));
}
