/*
 * Destacados Card: port of cti-commons/components/destacados-card (one legacy .content-box of an
 * Agrupacion destacados). Fields: title, titleLevel, titleSize, titleDescriptor, subtitle,
 * showLine,
 * standfirst, description, text, linkStyle, linkText, link, linkTarget, linkIcon, knowMoreStyle,
 * knowMoreText, knowMoreLink, knowMoreTarget, knowMoreIcon, iconSet, descriptor, icon, image, alt,
 * color, appearance. The column wrapper is set by the group.
 */
import {
  cellHref, cellText, cls, el, readBlock,
} from '../../scripts/cti-commons.js';
import {
  bullets, buttonTemplate, imageSource, imageTemplate, richContent, textTemplate, titleTemplate,
} from '../../scripts/cti-atoms.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

const FIELDS = ['title', 'titleLevel', 'titleSize', 'titleDescriptor', 'subtitle', 'showLine', 'standfirst',
  'description', 'text', 'linkStyle', 'linkText', 'link', 'linkTarget', 'linkIcon', 'knowMoreStyle',
  'knowMoreText', 'knowMoreLink', 'knowMoreTarget', 'knowMoreIcon', 'iconSet', 'descriptor', 'icon', 'image',
  'alt', 'color', 'appearance'];
const LINE_APPEARANCES = ['content-box--border-yellow', 'content-box--border-orange', 'content-box--border-cyan'];

export default function decorate(block) {
  const { cells } = readBlock(block, FIELDS);
  const value = (name) => cellText(cells[name]);
  const target = (name) => (['true', '_blank'].includes(value(name)) ? '_blank' : null);
  const titleText = richContent(cells.title, true);
  const withoutSquare = value('iconSet') === 'none' || LINE_APPEARANCES.includes(value('appearance'));
  const descriptorMode = value('iconSet') === 'descriptor';
  const descriptor = withoutSquare ? '' : value('descriptor');
  const hasIcon = !withoutSquare && !descriptorMode && !!value('icon');
  const source = imageSource(cells.image);
  const hasImage = !withoutSquare && !!source;
  const link = cellHref(cells.link);
  const knowMore = cellHref(cells.knowMoreLink);
  const text = bullets(richContent(cells.text));
  const hasContent = value('title') || value('descriptor') || value('titleDescriptor') || value('subtitle')
    || value('standfirst') || value('description') || text || value('icon') || source || link || knowMore;
  block.textContent = '';
  if (!hasContent) return;

  const textSquare = descriptor && (descriptorMode || (!hasImage && !hasIcon));
  const imageSquare = hasImage && !textSquare;
  const noSquare = !hasImage && !descriptor && !hasIcon;
  const iconClass = value('iconSet') === 'pictoDSL' ? `pictoDSL pictoDSL-${value('icon')}` : `icon icon--${value('icon')}`;
  const linkStyle = value('linkStyle');
  const knowMoreStyle = value('knowMoreStyle');
  const heading = titleTemplate({
    title: titleText,
    titleLevel: value('titleLevel') || '3',
    titleSize: value('titleSize'),
    descriptor: value('titleDescriptor'),
    descriptorLevel: 'p',
    subtitle: value('subtitle'),
    standfirst: richContent(cells.standfirst),
    showLine: value('showLine') === 'true',
    cssClass: 'section-heading_second mb-24',
  });
  if (heading && cells.title) moveInstrumentation(cells.title, heading);
  block.append(el(
    'div',
    {
      class: cls(
        'content-box icon-hover-lift__container',
        value('color') ? `content-box--${value('color')}` : '',
        imageSquare ? 'content-box_image' : '',
        hasIcon && !textSquare && !imageSquare ? 'content-box_icon' : '',
        textSquare ? 'content-box_text' : '',
        value('appearance'),
        noSquare ? 'content-box--no-square' : '',
      ),
    },
    textSquare ? el('div', { class: 'content-box__square' }, el('div', { class: 'content-box__inner-text' }, descriptor)) : null,
    imageSquare ? el('div', { class: 'content-box__square' }, el('div', {}, imageTemplate(source, { alt: value('alt'), lazy: true }))) : null,
    !textSquare && !imageSquare && hasIcon ? el('div', { class: 'content-box__square' }, el('span', { class: iconClass, 'aria-hidden': 'true' })) : null,
    el(
      'div',
      { class: 'content-box__content' },
      el(
        'div',
        {},
        imageSquare && descriptor ? el('div', { class: 'content-box__desc' }, descriptor) : null,
        heading,
        value('description') ? el('h3', { class: 'content-box__content__title' }, value('description')) : null,
        textTemplate(text),
      ),
      link || knowMore ? el(
        'div',
        { class: 'content-box__footer mt-16' },
        link ? buttonTemplate({
          text: value('linkText'),
          link,
          target: target('linkTarget'),
          variant: { 'text-link': 'text-link', button: '' }[linkStyle] ?? 'icon',
          cssClass: linkStyle === 'button' ? 'btn--primary btn--small' : '',
          icon: value('linkIcon'),
          ariaLabel: value('linkText') || cellText(cells.title),
        }) : null,
        knowMore ? buttonTemplate({
          text: value('knowMoreText'),
          link: knowMore,
          target: target('knowMoreTarget'),
          variant: { icon: 'icon', button: '' }[knowMoreStyle] ?? 'text-link',
          cssClass: knowMoreStyle === 'button' ? 'btn--primary btn--small' : '',
          icon: value('knowMoreIcon'),
          ariaLabel: value('knowMoreText') || cellText(cells.title),
        }) : null,
      ) : null,
    ),
  ));
}
