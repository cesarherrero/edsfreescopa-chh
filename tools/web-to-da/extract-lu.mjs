/*
 * Browser-side extractor of bankinter.lu (legacy OpenText markup) for import-lu.mjs. Runs in the
 * live page (page.evaluate) and maps every root of `main > section` to the EDS block that ports
 * its component, with the field names of the block (see blocks/<block>/<block>.js). Self-contained:
 * Playwright serialises the function, so every helper lives inside it.
 * @param {{ pages: Object<string, string>, origin: string }} options live URL -> EDS path
 * @returns {{ sections: Array<Array<{ name: string, rows: string[][] }>>, warnings: string[] }}
 */
export default function extractPage({ pages, origin }) {
  const warnings = [];
  const SIZES = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  const KEEP = new Set(['P', 'UL', 'OL', 'LI', 'STRONG', 'EM', 'U', 'A', 'BR', 'H1', 'H2', 'H3', 'H4',
    'H5', 'H6', 'SUP', 'SUB', 'IMG', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH']);
  const RENAME = { B: 'STRONG', I: 'EM' };
  const INLINE = new Set(['STRONG', 'EM', 'U', 'A', 'BR', 'SUP', 'SUB', 'IMG', 'SPAN', 'B', 'I']);
  const DROP = '.sr-only, .ocu, .icon, .pictoDSL, script, style, button';

  const esc = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const squash = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const text = (node) => {
    if (!node) return '';
    const copy = node.cloneNode(true);
    copy.querySelectorAll(DROP).forEach((e) => e.remove());
    return squash(copy.textContent);
  };
  const levelOf = (heading) => (heading && /^H[1-6]$/.test(heading.tagName) ? heading.tagName[1] : '');
  const sizeOf = (node) => (node ? SIZES.find((s) => node.classList.contains(s)) || '' : '');
  const modifier = (node, prefix) => {
    const name = [...(node?.classList || [])]
      .find((c) => c.startsWith(prefix) && c.length > prefix.length);
    return name ? name.substring(prefix.length) : '';
  };
  const colOf = (node, breakpoint = 'md') => {
    const name = [...(node?.classList || [])].find((c) => c.startsWith(`col-${breakpoint}-`));
    return name ? name.split('-').pop() : '';
  };

  /** Live URL -> EDS path for pages, absolute URL for the rest (assets are rewritten later). */
  function link(href) {
    const raw = (href || '').trim();
    // cookie preferences of OneTrust: the cti-commons blocks open them with this link
    if (/OneTrust\.ToggleInfoDisplay/.test(raw)) return '#cookie-settings';
    if (!raw || raw === '#' || /^javascript:/i.test(raw)) return '';
    if (/^(mailto|tel):/i.test(raw)) return raw.replace(/^(mailto|tel):\s+/i, '$1:');
    let url;
    try {
      url = new URL(raw, window.location.href);
    } catch (e) {
      return raw;
    }
    const host = (value) => value.replace(/^www\./, '');
    if (host(url.hostname) !== host(new URL(origin).hostname)) return url.href;
    const key = `${origin}${url.pathname.replace(/\/$/, '')}`;
    if (pages[key]) return `${pages[key]}${url.hash}`;
    if (url.pathname === '/' || url.pathname === '') return url.href;
    if (!/\.[a-z0-9]{2,5}$/i.test(url.pathname)) warnings.push(`internal link not migrated: ${url.href}`);
    return url.href;
  }

  /** Rich text: only the tags DA keeps, links mapped, inline runs wrapped in paragraphs. */
  function rich(...nodes) {
    const out = document.createElement('div');
    const copyInto = (source, target) => {
      source.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          target.append(child.textContent.replace(/\s+/g, ' '));
          return;
        }
        if (child.nodeType !== Node.ELEMENT_NODE || child.matches(DROP)) return;
        const tag = RENAME[child.tagName] || child.tagName;
        if (!KEEP.has(tag)) {
          copyInto(child, target);
          if (!INLINE.has(child.tagName)) target.append(document.createElement('hr-split'));
          return;
        }
        const copy = document.createElement(tag);
        if (tag === 'A') {
          const href = link(child.getAttribute('href'));
          if (!href) {
            copyInto(child, target);
            return;
          }
          copy.setAttribute('href', href);
        }
        if (tag === 'IMG') {
          copy.setAttribute('src', new URL(child.getAttribute('src'), window.location.href).href);
          copy.setAttribute('alt', child.getAttribute('alt') || '');
        }
        if (tag === 'OL' || (tag === 'UL' && child.classList.contains('list--ordered'))) {
          const ol = document.createElement('ol');
          copyInto(child, ol);
          target.append(ol);
          return;
        }
        copyInto(child, copy);
        target.append(copy);
      });
    };
    nodes.filter(Boolean).forEach((node) => {
      copyInto(node, out);
      out.append(document.createElement('hr-split'));
    });
    // wrap the inline runs of the top level (and of list items with blocks) in paragraphs
    const result = document.createElement('div');
    let paragraph = null;
    [...out.childNodes].forEach((child) => {
      const inline = child.nodeType === Node.TEXT_NODE || INLINE.has(child.tagName);
      if (inline) {
        if (!paragraph) paragraph = document.createElement('p');
        paragraph.append(child);
      } else {
        if (paragraph) result.append(paragraph);
        paragraph = null;
        if (child.tagName !== 'HR-SPLIT') result.append(child);
      }
    });
    if (paragraph) result.append(paragraph);
    result.querySelectorAll('hr-split').forEach((e) => e.remove());
    result.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, strong, em').forEach((e) => {
      if (!e.textContent.trim() && !e.querySelector('img')) e.remove();
    });
    result.querySelectorAll('p').forEach((p) => {
      while (p.firstChild?.nodeName === 'BR') p.firstChild.remove();
      while (p.lastChild?.nodeName === 'BR') p.lastChild.remove();
    });
    result.querySelectorAll('p p').forEach((p) => p.replaceWith(...p.childNodes));
    return result.innerHTML.replace(/\s+</g, ' <').replace(/>\s+/g, '> ')
      .replace(/\s*(<\/?(?:p|ul|ol|li|h[1-6]|table|tbody|thead|tr|td|th)(?:\s[^>]*)?>)\s*/g, '$1')
      .trim();
  }

  /** Inline content of a heading (strong/em/links kept), without the wrapping paragraph. */
  const inline = (node) => rich(node).replace(/^<p>([\s\S]*)<\/p>$/, '$1');

  const p = (value) => (value ? `<p>${esc(value)}</p>` : '');
  const a = (href) => (href ? `<p><a href="${esc(href)}">${esc(href)}</a></p>` : '');
  const img = (node) => (node?.getAttribute('src')
    ? `<p><img src="${esc(new URL(node.getAttribute('src'), window.location.href).href)}" alt="${esc(node.getAttribute('alt') || '')}"></p>` : '');
  const html = (value) => (value && !value.startsWith('<') ? `<p>${value}</p>` : value || '');

  /** Key-value block: rows "field | value", empty values left out. */
  function block(name, fields, lists = []) {
    const rows = Object.entries(fields).filter(([, v]) => v).map(([k, v]) => [p(k), v]);
    return { name, rows: [...rows, ...lists] };
  }

  /** Title atom fields from a .section-heading (or loose headings), with a prefix. */
  function titleFields(heading, descriptor, prefix = 'title') {
    if (!heading) return {};
    return {
      [prefix]: html(inline(heading)),
      [`${prefix}Level`]: p(levelOf(heading)),
      [`${prefix}Type`]: p(sizeOf(heading)),
      [`${prefix}Descriptor`]: p(text(descriptor)),
      [`${prefix}DescriptorLevel`]: p(descriptor && levelOf(descriptor) !== '1' ? levelOf(descriptor) || 'p' : ''),
      [`${prefix}DescriptorSize`]: p(descriptor && sizeOf(descriptor) !== 'h6' ? sizeOf(descriptor) : ''),
    };
  }

  function linkFields(anchor, prefix) {
    if (!anchor) return {};
    return {
      [prefix]: a(link(anchor.getAttribute('href'))),
      [`${prefix}Text`]: p(text(anchor)),
      [`${prefix}NewTab`]: p(anchor.target === '_blank' ? 'true' : ''),
    };
  }

  // --- components -------------------------------------------------------------------------

  function title(row) {
    const sh = row.querySelector(':scope > .section-heading');
    const second = sh.classList.contains('section-heading_second');
    const color = modifier(sh, 'section-heading_second_');
    return block('title', {
      ...titleFields(sh.querySelector('.section-heading__title'), sh.querySelector('.section-heading__descriptor')),
      titleSubtitle: rich(sh.querySelector('.section-heading__description')),
      titleShowLine: p(sh.querySelector('.section-heading__line') ? 'true' : ''),
      titleVariant: p(second ? 'title--secondary' : ''),
      titleLineColor: p(second && color ? `title--${color}` : ''),
    });
  }

  function simpleInfo(root) {
    const cols = [...root.querySelectorAll(':scope > .row > div')];
    const columns = cols.some((c) => colOf(c) === '4') ? '3' : (cols.some((c) => ['5', '6'].includes(colOf(c))) && '2') || '1';
    const margin = [['margin-bottom_64', '64'], ['margin-bottom_40', '40'], ['margin-bottom_32', '32'], ['mb-0', '0']]
      .find(([c]) => root.classList.contains(c))?.[1] || '';
    const firstTitle = root.querySelector('.simple-info__title');
    const blocks = [block('simple-info', {
      columns: p(columns),
      titleLevel: p(levelOf(firstTitle)),
      titleSize: p(sizeOf(firstTitle)),
      margin: p(margin),
      id: p(root.id && !root.id.includes('VgnVCM') ? root.id : ''),
    })];
    cols.forEach((col) => {
      const textNode = col.querySelector('.simple-info__text')?.cloneNode(true);
      const heading = textNode?.querySelector('.simple-info__title');
      heading?.remove();
      const square = col.querySelector('.simple-info__square .icon, .simple-info__square .pictoDSL');
      const line = col.querySelector('.simple-info__line');
      const image = col.querySelector('img:not(.simple-info__text img)');
      const anchor = col.querySelector(':scope > a, :scope > div > a.text-link:not(.simple-info__text a)');
      blocks.push(block('simple-info-card', {
        title: p(text(heading)),
        text: rich(textNode),
        image: img(image),
        alt: p(image?.getAttribute('alt')),
        view: p((square && 'square') || (line && 'line') || ''),
        itemIcon: p(modifier(square, 'icon--') || modifier(square, 'pictoDSL-')),
        color: p(modifier(col, 'simple-info_')),
        linkText: p(text(anchor)),
        link: a(link(anchor?.getAttribute('href'))),
        linkTarget: p(anchor?.target === '_blank' ? 'true' : ''),
      }));
    });
    return blocks;
  }

  function contentBlockText(textNode) {
    const f = {};
    const texts = [];
    [...textNode.children].forEach((child) => {
      if (child.matches('.content-block__claim')) Object.assign(f, titleFields(child, f.$descriptor));
      else if (/^H[1-6]$/.test(child.tagName) && child.classList.contains('text-uppercase')) f.$descriptor = child;
      else if (child.matches('a.text-link, a.btn')) {
        Object.assign(f, linkFields(child, 'primaryLink'));
        f.linkStyle = p(child.classList.contains('btn') ? 'button' : 'text-link');
      } else if (child.matches('.h5, .content-block__paragraph')) f.standfirst = rich(child);
      else if (child.matches('.content-block__actions, .content-block__footer')) {
        const anchor = child.querySelector('a');
        Object.assign(f, linkFields(anchor, 'primaryLink'));
        f.linkStyle = p(anchor?.classList.contains('btn') ? 'button' : 'text-link');
      } else texts.push(child);
    });
    if (f.$descriptor && !f.title) Object.assign(f, titleFields(f.$descriptor));
    delete f.$descriptor;
    f.text = rich(...texts);
    return f;
  }

  function contentBlock(root) {
    const textNode = root.querySelector('.content-block__text');
    const textCol = textNode?.closest('[class*="col-"]');
    const image = root.querySelector('.content-block__image img');
    const imageCol = image?.closest('[class*="col-"]');
    const columnsOrder = [...root.querySelectorAll('[class*="col-"]')];
    const left = !!(imageCol && textCol
      && columnsOrder.indexOf(imageCol) < columnsOrder.indexOf(textCol));
    const columns = imageCol ? `${colOf(textCol)}-${colOf(imageCol)}` : '';
    const footer = root.querySelector('.content-block__footer a');
    const f = textNode ? contentBlockText(textNode) : {};
    if (footer && !f.primaryLinkText) {
      Object.assign(f, linkFields(footer, 'primaryLink'));
      f.linkStyle = p(footer.classList.contains('btn') ? 'button' : 'text-link');
    }
    const style = [['content-block_image-top-right', 'top-right'], ['content-block_image-in', 'in'], ['content-block_image-out', 'out']]
      .find(([c]) => root.classList.contains(c))?.[1];
    const color = [...root.classList].map((c) => c.match(/^content-block_([a-z-]+)$/)?.[1])
      .find((c) => c && !c.startsWith('image-'));
    return [block('content-block', {
      type: p('image'),
      imagePosition: p(image && left ? 'left' : ''),
      imageStyle: p(style),
      columns: p(['8-4', '7-4', '7-5', '6-5', '5-6', '5-7'].includes(columns) ? columns : ''),
      color: p(color),
      ...f,
      image: img(image),
      imageAlt: p(image?.getAttribute('alt')),
    })];
  }

  function corporate(root) {
    const textNode = root.querySelector('.content-block__text');
    const descriptor = textNode.querySelector('.text-uppercase');
    const button = textNode.querySelector('.content-block__actions a');
    return [block('banner-carousel-corporatif', {
      ...titleFields(textNode.querySelector('.content-block__claim'), descriptor),
      standfirst: rich(textNode.querySelector('.content-block__paragraph')),
      ...linkFields(button, 'button'),
    }, [...root.querySelectorAll('.carusel-corporate__slide img')]
      .map((image) => [p('slide'), img(image), p(image.getAttribute('alt'))]))];
  }

  function destacadoSimple(root) {
    const heading = root.querySelector('.featured-box__title');
    const body = heading?.closest('[class*="col-"]')?.nextElementSibling;
    return [block('destacado-simple', {
      type: p('box'),
      title: html(inline(heading)),
      titleLevel: p(levelOf(heading)),
      titleSize: p(sizeOf(heading)),
      standfirst: rich(body),
      color: p(modifier(root, 'featured-box_').replace(/^large$/, '')
        || [...root.classList].map((c) => c.match(/^featured-box_([a-z-]+)$/)?.[1]).find((c) => c && c !== 'large')),
    })];
  }

  function destacadoPrincipal(root) {
    const box = root.querySelector('.featured-box');
    const heading = box.querySelector('.featured-box__title');
    return [block('destacado-principal', {
      presentation: p('standard'),
      color: p(modifier(box, 'featured-box--')),
      ...titleFields(heading),
      ...linkFields(box.querySelector('a.featured-box__link'), 'primaryLink'),
    })];
  }

  function productFeatures(root) {
    const blocks = [block('agrupacion-destacados', { columns: p(root.dataset.elements || '3') })];
    root.querySelectorAll('.content-box').forEach((card) => {
      const square = card.querySelector('.content-box__square .icon, .content-box__square .pictoDSL');
      const heading = card.querySelector('.section-heading__title');
      const content = card.querySelector('.content-box__content')?.cloneNode(true);
      content?.querySelectorAll('.section-heading').forEach((e) => e.remove());
      blocks.push(block('destacados-card', {
        title: html(inline(heading)),
        titleLevel: p(levelOf(heading)),
        titleSize: p(sizeOf(heading)),
        text: rich(content),
        iconSet: p(square?.classList.contains('pictoDSL') ? 'pictoDSL' : ''),
        icon: p(modifier(square, 'icon--') || modifier(square, 'pictoDSL-')),
        color: p(modifier(card, 'content-box--')),
      }));
    });
    return blocks;
  }

  function bannerWide(root) {
    const anchor = root.querySelector('.content-box__footer a');
    const titulo = root.querySelector('.banner-wide__titulo');
    return [block('banner-imagen-de-fondo', {
      boxPosition: p(root.querySelector('.justify-content-start') ? 'left' : ''),
      linkStyle: p(anchor && !anchor.classList.contains('btn') ? 'text-link' : ''),
      title: html(inline(titulo)),
      standfirst: rich(root.querySelector('.banner-wide__texto')),
      image: img(root.querySelector('img.banner-wide__img')),
      imageAlt: p(root.querySelector('img.banner-wide__img')?.getAttribute('alt')),
      ...linkFields(anchor, 'primaryLink'),
    })];
  }

  function faqs(root) {
    const items = [];
    root.querySelectorAll(':scope > .conditions-faqs__item').forEach((item) => {
      const content = item.classList.contains('conditions-faqs__item--list')
        ? item.querySelector('.conditions-faqs__item__content')
        : item.nextElementSibling;
      const parts = [...(content?.querySelectorAll(':scope > .row') || [])].map((row) => {
        const subtitle = row.querySelector('.conditions-faqs__item__subtitle');
        const body = [...row.children].filter((c) => !c.contains(subtitle));
        return `${subtitle ? `<h3>${inline(subtitle)}</h3>` : ''}${rich(...body)}`;
      });
      items.push([p(text(item.querySelector('.conditions-faqs__item__title'))), parts.join('') || rich(content)]);
    });
    return [block('accordion', { headingElement: p('h3'), showMore: p('true') }, items)];
  }

  function downloads(row) {
    const cols = [...row.children];
    const blocks = [block('agrupacion-de-enlaces', {
      variant: p('download-box'),
      columns: p(cols.some((c) => colOf(c, 'lg') === '6') ? '2' : '1'),
    })];
    cols.forEach((col) => {
      const anchor = col.querySelector('a');
      const icon = modifier(col.querySelector('[class*="content-box-simple__cuadra"]'), 'icon--');
      const detail = modifier(col.querySelector('.content-box-simple__detail'), 'icon--');
      blocks.push(block('enlace-card', {
        linkText: p(text(col.querySelector('.content-box-simple__texto'))),
        link: a(link(anchor?.getAttribute('href'))),
        linkTarget: p(anchor?.target === '_blank' ? 'true' : ''),
        icon: p(icon && icon !== 'document-16' ? icon : ''),
        detailIcon: p(detail && detail !== 'download-16' ? detail : ''),
      }));
    });
    return blocks;
  }

  function orderedList(root) {
    const ul = root.querySelector('ul.list--ordered-box');
    const firstTitle = ul.querySelector(':scope > li > h1, :scope > li > h2, :scope > li > h3, :scope > li > h4');
    const spacing = ['margin-bottom_40', 'mb-0'].find((c) => root.classList.contains(c))
      || (root.classList.contains('mb-24') ? 'mb-24 mb-sm-40' : '');
    const items = [...ul.children].map((li) => {
      const copy = li.cloneNode(true);
      const heading = copy.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5');
      heading?.remove();
      return [p('list1'), p(text(heading)), rich(copy)];
    });
    return [block('lista-colores-numerada', {
      layout: p('single'),
      list1Color: p(modifier(ul, 'list--ordered-box-')),
      itemTitleLevel: p(levelOf(firstTitle) !== '3' ? levelOf(firstTitle) : ''),
      itemTitleSize: p(sizeOf(firstTitle) !== 'h4' ? sizeOf(firstTitle) : ''),
      spacing: p(spacing),
    }, items)];
  }

  /** One Mapa Web with a section per column of the live row (the columns field splits them). */
  function siteMap(row) {
    const cols = [...row.children];
    const sections = cols.filter((col) => col.querySelector('.mapa-web')).map((col) => {
      const map = col.querySelector('.mapa-web');
      const sh = map.querySelector('.section-heading');
      const groups = [];
      let current = null;
      [...map.children].forEach((child) => {
        if (child.matches('.mapa-web__title')) {
          const anchor = child.querySelector('a');
          const label = text(child);
          if (label || anchor) {
            current = anchor ? `<p><a href="${esc(link(anchor.getAttribute('href')))}">${esc(label)}</a></p>` : p(label);
            groups.push(current);
          }
        } else if (child.matches('ul')) {
          const lis = [...child.querySelectorAll(':scope > li > a')]
            .filter((anchor) => link(anchor.getAttribute('href')) && text(anchor))
            .map((anchor) => `<li><a href="${esc(link(anchor.getAttribute('href')))}">${esc(text(anchor))}</a></li>`);
          if (lis.length) groups.push(`<ul>${lis.join('')}</ul>`);
        }
      });
      return [p('section'), p(text(sh?.querySelector('.section-heading__title'))),
        p(modifier(sh, 'section-heading_second_')), groups.join('')];
    });
    return [block('mapa-web', {
      mode: p('manual'),
      columns: p(cols.length > 1 ? String(Math.min(cols.length, 4)) : ''),
    }, sections)];
  }

  function defaultContent(node) {
    warnings.push(`default content: ${node.tagName.toLowerCase()}.${[...node.classList].join('.')}`);
    return [{ name: '', rows: [[rich(node)]] }];
  }

  function convert(node) {
    if (node.matches('.row') && node.querySelector(':scope > .section-heading')) return [title(node)];
    if (node.matches('.simple-info')) return simpleInfo(node);
    if (node.matches('.content-block--corporate')) return corporate(node);
    if (node.matches('.content-block')) return contentBlock(node);
    if (node.matches('.featured-box__wrapper')) return destacadoPrincipal(node);
    if (node.matches('.featured-box')) return destacadoSimple(node);
    if (node.matches('.product-features')) return productFeatures(node);
    if (node.matches('.banner-wide')) return bannerWide(node);
    if (node.matches('.conditions-faqs')) return faqs(node);
    if (node.matches('.row') && node.querySelector('.content-box--icon-display')) return downloads(node);
    if (node.querySelector('ul.list--ordered-box')) return orderedList(node);
    if (node.matches('.row') && node.querySelector('.mapa-web')) return siteMap(node);
    if (!text(node) && !node.querySelector('img')) return [];
    return defaultContent(node);
  }

  const sections = [...document.querySelectorAll('main > section')]
    .map((section) => [...section.children].flatMap(convert))
    .filter((section) => section.length);
  return { sections, warnings };
}
