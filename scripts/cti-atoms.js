/*
 * Atoms of cti-commons (templates/title.html, text.html, image.html, button.html and the atom
 * components embedded with templates/atoms.html) for the ported blocks. An embedded atom is a set
 * of block fields with the prefix of its node name, as in the Content Block port:
 * title, titleType, titleLevel, titleDescriptor...; image, imageAlt...; <link>, <link>Text...
 */
import { isSameOriginImage, moveInstrumentation } from './scripts.js';
import {
  cellHref, cellText, cls, el, oneOf, resolveLink,
} from './cti-commons.js';

export const LEVELS = ['1', '2', '3', '4', '5', '6'];
export const SIZES = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

// Style System of the Title policy (conf/cti-commons/settings/wcm/policies, "Content Title")
export const TITLE_VARIANTS = ['title--secondary'];
export const TITLE_LINE_COLORS = ['title--cyan', 'title--yellow', 'title--gray-business', 'title--gray-dark',
  'title--bkj-yellow', 'title--bkj-turquoise', 'title--bkj-blue', 'title--ca-grey-input',
  'title--bki-green', 'title--bki-orange'];

/** Field names of an embedded atom (the Content Block names). */
export const ATOM_FIELDS = {
  title: (p = 'title') => [p, `${p}Type`, `${p}Level`, `${p}Descriptor`, `${p}DescriptorLevel`,
    `${p}DescriptorSize`, `${p}Subtitle`, `${p}Standfirst`, `${p}ShowLine`, `${p}Id`, `${p}Variant`,
    `${p}LineColor`],
  image: (p = 'image') => [p, `${p}Alt`, `${p}Title`, `${p}DisplayPopupTitle`, `${p}Link`, `${p}LinkNewTab`],
  link: (p) => [p, `${p}Text`, `${p}NewTab`, `${p}Icon`, `${p}AccessibilityLabel`],
};

/** Rich text as AEM renders it: plain links (decorateButtons makes buttons of lone links). */
export function legacyRichText(content) {
  content?.querySelectorAll?.('a.button, .button-container').forEach((node) => {
    node.classList.remove('button', 'primary', 'secondary', 'button-container');
    if (!node.classList.length) node.removeAttribute('class');
  });
  // DA lists carry no class: numbered lists get the legacy .list--ordered
  content?.querySelectorAll?.('ol:not([class])').forEach((ol) => {
    ol.className = 'list list--ordered';
    [...ol.children].forEach((li) => li.classList.add('list__item'));
  });
  return content;
}

/** Rich content of a cell; inline unwraps a single paragraph or heading (titles). */
export function richContent(cell, inline) {
  if (!cell || (!cellText(cell) && !cell.querySelector('img'))) return null;
  const only = cell.firstElementChild;
  const single = only && cell.children.length === 1 && /^(P|H[1-6])$/.test(only.tagName)
    && [...cell.childNodes].every((n) => n === only || !n.textContent.trim());
  const fragment = document.createDocumentFragment();
  fragment.append(...[...(inline && single ? only.childNodes : cell.childNodes)]
    .map((n) => n.cloneNode(true)));
  return legacyRichText(fragment);
}

/** Same-origin images get the EDS optimised renditions; others keep their URL. */
export function imageSource(cell) {
  if (!cell) return null;
  const img = cell.querySelector('img');
  const src = img?.getAttribute('src') || cellHref(cell);
  if (!src || !resolveLink(src)) return null;
  const absolute = new URL(src, window.location.href).href;
  const result = { img, width: img?.getAttribute('width'), height: img?.getAttribute('height') };
  if (!isSameOriginImage(absolute) || /\.svg$/i.test(new URL(absolute).pathname)) {
    return { ...result, src: absolute };
  }
  const { pathname } = new URL(absolute);
  const url = (width) => `${pathname}?width=${width}&format=webply&optimize=medium`;
  return {
    ...result,
    src: url(750),
    srcset: [400, 750, 1200, 2000].map((w) => `${url(w)} ${w}w`).join(', '),
  };
}

/** Field accessors over the cells read by readBlock. */
export function fields(cells) {
  const value = (name) => cellText(cells[name]);
  return {
    cells,
    value,
    flag: (name) => ['true', '_blank'].includes(value(name).toLowerCase()),
    href: (name) => cellHref(cells[name]),
    has: (name) => !!richContent(cells[name]),
    rich: (name, inline) => richContent(cells[name], inline),
    oneOf: (name, allowed, fallback) => oneOf(value(name), allowed, fallback),
  };
}

/** templates/title.html: nothing when title, descriptor, subtitle and standfirst are empty. */
export function titleTemplate({
  title, titleLevel, titleSize, descriptor, descriptorLevel, descriptorSize, subtitle, standfirst,
  showLine, id, cssClass,
}) {
  if (!title && !descriptor && !subtitle && !standfirst) return null;
  const level = oneOf(`${titleLevel || ''}`, LEVELS, '2');
  const descriptorTag = `${descriptorLevel || '1'}` === 'p' ? 'p' : `h${oneOf(`${descriptorLevel || ''}`, LEVELS, '1')}`;
  return el(
    'div',
    { id, class: cls('section-heading', cssClass) },
    descriptor ? el(descriptorTag, { class: cls('section-heading__descriptor text-uppercase', descriptorSize || 'h6', 'mb-24') }, descriptor) : null,
    title ? el(`h${level}`, { class: cls('section-heading__title', titleSize) }, title) : null,
    subtitle ? el('div', { class: 'section-heading__description' }, subtitle) : null,
    showLine ? el('div', { class: 'section-heading__line', 'aria-hidden': 'true' }) : null,
    standfirst ? el('div', { class: 'mt-24' }, standfirst) : null,
  );
}

/** templates/text.html (rich text). */
export function textTemplate(content, { id, cssClass } = {}) {
  if (!content) return null;
  return el('div', { id, class: cls('cmp-text', cssClass) }, content);
}

/** BulletText: the lists of the rich text take the orange checks of the legacy. */
export function bullets(content) {
  content?.querySelectorAll?.('ul').forEach((ul) => {
    if (!ul.attributes.length) ul.className = 'list_bullets';
  });
  return content;
}

/** templates/image.html: alt "" + role presentation for decorative images. */
export function imageTemplate(source, {
  alt, title, displayPopupTitle, lazy, link, target, cssClass, imageClass,
} = {}) {
  if (!source) return null;
  const img = el('img', {
    class: cls('cmp-image__image', imageClass),
    src: source.src,
    srcset: source.srcset,
    width: source.width,
    height: source.height,
    loading: lazy ? 'lazy' : null,
    title: displayPopupTitle ? title : null,
  });
  img.setAttribute('alt', alt || '');
  if (!alt) img.setAttribute('role', 'presentation');
  img.setAttribute('itemprop', 'contentUrl');
  if (source.img) moveInstrumentation(source.img, img);
  const rel = target === '_blank' ? 'noopener noreferrer' : null;
  return el(
    'div',
    { class: cls('cmp-image', cssClass), itemscope: true, itemtype: 'http://schema.org/ImageObject' },
    link ? el('a', {
      class: 'cmp-image__link', href: link, target, rel,
    }, img) : img,
    title && !displayPopupTitle ? el('span', { class: 'cmp-image__title', itemprop: 'caption' }, title) : null,
    title && displayPopupTitle ? el('meta', { itemprop: 'caption', content: title }) : null,
  );
}

/** templates/button.html: variant '' (.btn), 'text-link' or 'icon' (circle button). */
export function buttonTemplate({
  text, link, target, icon, ariaLabel, cssClass, variant,
}) {
  const rel = target === '_blank' ? 'noopener noreferrer' : null;
  if (variant === 'text-link') {
    return el(
      'a',
      {
        class: cls('text-link', cssClass), href: link || '#', target, rel, 'aria-label': ariaLabel,
      },
      `${text || ''} `,
      el('span', { 'aria-hidden': 'true', class: `icon icon--${icon || 'arrow-right-2-16'} icon--24` }),
    );
  }
  if (variant === 'icon') {
    return el(
      'a',
      {
        class: cls('btn btn--primary btn--rounded', cssClass), href: link || '#', target, rel, 'aria-label': ariaLabel,
      },
      el('span', { 'aria-hidden': 'true', class: `icon icon--${icon || 'arrow-right-16'}` }),
      el('span', { class: 'sr-only' }, text),
    );
  }
  const content = [
    text ? el('span', { class: 'cmp-button__text' }, text) : null,
    icon ? el('span', { class: `cmp-button__icon cmp-button__icon--${icon}`, 'aria-hidden': 'true' }) : null,
  ];
  return link
    ? el('a', {
      class: cls('cmp-button btn', cssClass), href: link, target, rel, 'aria-label': ariaLabel,
    }, content)
    : el('button', { type: 'button', class: cls('cmp-button btn', cssClass), 'aria-label': ariaLabel }, content);
}

/** Embedded atoms (templates/atoms.html): the atom inside its component wrapper. */
export function atoms(f) {
  return {
    /** components/title: falls back to nothing (EDS has no page title fallback inside a block). */
    title(wrapperClass, p = 'title') {
      if (!f.value(p) && !f.value(`${p}Descriptor`)) return null;
      const heading = titleTemplate({
        title: f.rich(p, true),
        titleLevel: f.value(`${p}Level`),
        titleSize: f.oneOf(`${p}Type`, SIZES, ''),
        descriptor: f.value(`${p}Descriptor`),
        descriptorLevel: f.oneOf(`${p}DescriptorLevel`, [...LEVELS, 'p'], '1'),
        descriptorSize: f.oneOf(`${p}DescriptorSize`, SIZES, 'h6'),
        subtitle: f.rich(`${p}Subtitle`),
        standfirst: f.rich(`${p}Standfirst`),
        showLine: f.flag(`${p}ShowLine`),
        id: f.value(`${p}Id`),
      });
      if (f.cells[p]) moveInstrumentation(f.cells[p], heading);
      return el('div', {
        class: cls(
          'title',
          f.oneOf(`${p}Variant`, TITLE_VARIANTS, ''),
          f.oneOf(`${p}LineColor`, TITLE_LINE_COLORS, ''),
          wrapperClass,
        ),
      }, heading);
    },

    /** components/text (bullets: text/bullets.html). */
    text(name, wrapperClass, withBullets) {
      const content = f.rich(name);
      if (!content) return null;
      const cmp = textTemplate(withBullets ? bullets(content) : content);
      moveInstrumentation(f.cells[name], cmp);
      return el('div', { class: cls('text', wrapperClass) }, cmp);
    },

    /** components/image. */
    image(wrapperClass, p = 'image') {
      const source = imageSource(f.cells[p]);
      if (!source) return null;
      return el('div', { class: cls('image', wrapperClass) }, imageTemplate(source, {
        alt: f.value(`${p}Alt`),
        title: f.value(`${p}Title`),
        displayPopupTitle: f.flag(`${p}DisplayPopupTitle`),
        link: f.href(`${p}Link`),
        target: f.flag(`${p}LinkNewTab`) ? '_blank' : null,
        lazy: true,
      }));
    },

    /** components/button; selectors 'text-link[.black][.small][.second]': button/text-link.html */
    link(name, { wrapperClass = '', selectors = '' } = {}) {
      const text = f.value(`${name}Text`);
      const icon = f.value(`${name}Icon`);
      if (!text && !(icon && !selectors)) return null;
      const url = f.href(name);
      const target = f.flag(`${name}NewTab`) ? '_blank' : null;
      const ariaLabel = f.value(`${name}AccessibilityLabel`);
      let node;
      if (selectors.startsWith('text-link')) {
        const mods = selectors.split('.');
        node = el(
          'a',
          {
            href: url || '#',
            target,
            rel: target ? 'noopener noreferrer' : null,
            'aria-label': ariaLabel,
            class: cls('text-link', mods.includes('black') ? 'text-link--black' : '', mods.includes('second') ? 'link--margin-left' : ''),
          },
          `${text} `,
          el('span', { 'aria-hidden': 'true', class: `icon icon--arrow-right-2-16 ${mods.includes('small') ? 'icon--16' : 'icon--24'}` }),
        );
      } else {
        node = buttonTemplate({
          text, link: url, target, icon, ariaLabel,
        });
      }
      if (f.cells[`${name}Text`]) moveInstrumentation(f.cells[`${name}Text`], node);
      return el('div', { class: cls('button', wrapperClass) }, node);
    },
  };
}
