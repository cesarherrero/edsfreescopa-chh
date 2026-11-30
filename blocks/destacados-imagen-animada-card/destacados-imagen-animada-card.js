/*
 * Destacados Imagen Animada Card: port of cti-commons/components/destacados-imagen-animada-card
 * (legacy .content-box_no-square.content-box_separator). Fields: title, titleLevel, titleSize,
 * subtitle, text, linkStyle, linkText, link, linkTarget, knowMoreStyle, knowMoreText, knowMoreLink,
 * knowMoreTarget, image, alt. The column wrapper is set by the group.
 */
import {
  cellHref, cellText, el, readBlock,
} from '../../scripts/cti-commons.js';
import {
  bullets, buttonTemplate, imageSource, imageTemplate, richContent,
} from '../../scripts/cti-atoms.js';

const FIELDS = ['title', 'titleLevel', 'titleSize', 'subtitle', 'text', 'linkStyle', 'linkText', 'link',
  'linkTarget', 'knowMoreStyle', 'knowMoreText', 'knowMoreLink', 'knowMoreTarget', 'image', 'alt'];

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const target = (name) => (['true', '_blank'].includes(value(name)) ? '_blank' : null);
  const title = value('title');
  const text = bullets(richContent(cells.text));
  const source = imageSource(cells.image);
  const link = cellHref(cells.link);
  const knowMore = cellHref(cells.knowMoreLink);
  block.textContent = '';
  if (!title && !value('subtitle') && !text && !source && !link && !knowMore) return;

  const linkVariant = { 'text-link': 'text-link', icon: 'icon' }[value('linkStyle')] || '';
  const knowMoreVariant = { button: '', icon: 'icon' }[value('knowMoreStyle')] ?? 'text-link';
  block.append(el(
    'div',
    { class: 'content-box icon-hover-lift__container content-box_no-square content-box_separator' },
    el('div', { class: 'content-box__image-header' }, source ? imageTemplate(source, { alt: value('alt'), lazy: true }) : null),
    el(
      'div',
      { class: 'content-box__content' },
      el(
        'div',
        {},
        title || value('subtitle') ? el(
          'div',
          { class: 'content-box__content__title' },
          title ? el(`h${value('titleLevel') || '3'}`, { class: value('titleSize') || 'h5' }, title) : null,
          value('subtitle') ? el('p', { class: 'content-box__content__subtitle' }, value('subtitle')) : null,
        ) : null,
        text,
      ),
      link || knowMore ? el(
        'div',
        { class: 'content-box__footer mt-24 mt-sm-32 mb-0' },
        link ? buttonTemplate({
          text: value('linkText'),
          link,
          target: target('linkTarget'),
          variant: linkVariant,
          cssClass: linkVariant ? '' : 'btn--primary btn--small',
          ariaLabel: value('linkText') || title,
        }) : null,
        knowMore ? buttonTemplate({
          text: value('knowMoreText'),
          link: knowMore,
          target: target('knowMoreTarget'),
          variant: knowMoreVariant,
          cssClass: knowMoreVariant ? '' : 'btn--primary btn--small',
          ariaLabel: value('knowMoreText') || title,
        }) : null,
      ) : null,
    ),
  ));
}
