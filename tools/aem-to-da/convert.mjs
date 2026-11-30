/* eslint-disable no-console */
/*
 * AEM (cti-commons) -> Document Authoring converter for the blocks ported to EDS.
 * Reads the JSON of an AEM page (.infinity.json) and writes the DA document: every cti-commons
 * component becomes its block (same field names as the AEM dialog, see each block), card
 * components become the card blocks that follow their group, and the containers of the page
 * become sections. Used to migrate content and to check the blocks against AEM (same content).
 *
 * Usage: node tools/aem-to-da/convert.mjs <author origin> <page path> [user:password]
 *          [--map=/content/bankinter=] [--styles=styleids.json] > page.html
 */
import fs from 'fs';

const LINK_TARGET = (value) => (value === '_blank' ? 'true' : '');

let pathMap = [['/content/bankinter', '']];
let styleIds = {};

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function mapPath(value) {
  if (!value || !value.startsWith('/content/') || value.startsWith('/content/dam/')) return value;
  const [from, to] = pathMap.find(([prefix]) => value === prefix || value.startsWith(`${prefix}/`)) || [];
  return from === undefined ? value : `${to}${value.substring(from.length)}`;
}

const text = (value) => (value === undefined || value === null || value === '' ? '' : `<p>${esc(value)}</p>`);
const html = (value) => (value ? String(value).trim() : '');
const link = (value) => (value ? `<p><a href="${esc(mapPath(value))}">${esc(mapPath(value))}</a></p>` : '');
const image = (value, origin) => (value ? `<p><img src="${esc(value.startsWith('/content/dam/') ? `${origin}${value}` : value)}" alt=""></p>` : '');
const flag = (value) => (value === true || value === 'true' ? '<p>true</p>' : '');

const row = (...cells) => `<div>${cells.map((c) => `<div>${c}</div>`).join('')}</div>`;
const block = (name, rows) => `<div class="${name}">${rows.filter(Boolean).join('')}</div>`;
const fieldRows = (fields) => Object.entries(fields)
  .filter(([, value]) => value !== '' && value !== undefined && value !== null)
  .map(([key, value]) => row(text(key), value));

const children = (node) => Object.entries(node).filter(([key, value]) => value && typeof value === 'object'
  && !Array.isArray(value) && !key.startsWith('jcr:') && !key.startsWith('cq:') && !key.startsWith('rep:'));
const typeOf = (node) => (node['sling:resourceType'] || '').replace('cti-commons/components/', '');
const styleClasses = (node) => [].concat(node['cq:styleIds'] || []).map((id) => styleIds[`{Long}${id}`] || styleIds[id]).filter(Boolean);

/** Embedded atoms (templates/atoms.html) as prefixed fields, as the blocks read them. */
const atoms = {
  title(node, p = 'title') {
    if (!node) return {};
    const classes = styleClasses(node);
    return {
      [p]: html(node['jcr:title']) && `<p>${node['jcr:title']}</p>`,
      [`${p}Type`]: text(node.type),
      [`${p}Level`]: text(node.titleLevel),
      [`${p}Descriptor`]: text(node.descriptor),
      [`${p}DescriptorLevel`]: text(node.descriptorLevel),
      [`${p}DescriptorSize`]: text(node.descriptorSize),
      [`${p}Subtitle`]: html(node.subtitle),
      [`${p}Standfirst`]: html(node.standfirst),
      [`${p}ShowLine`]: flag(node.showLine),
      [`${p}Id`]: text(node.id),
      [`${p}Variant`]: text(classes.find((c) => c === 'title--secondary')),
      [`${p}LineColor`]: text(classes.find((c) => c !== 'title--secondary')),
    };
  },
  text: (node, p) => (node ? { [p]: html(node.text) } : {}),
  image(node, p = 'image', origin = '') {
    if (!node) return {};
    return {
      [p]: image(node.fileReference, origin),
      [`${p}Alt`]: text(node.isDecorative === 'true' ? '' : node.alt),
      [`${p}Title`]: text(node['jcr:title']),
      [`${p}DisplayPopupTitle`]: flag(node.displayPopupTitle),
      [`${p}Link`]: link(node.linkURL),
      [`${p}LinkNewTab`]: text(LINK_TARGET(node.linkTarget)),
    };
  },
  link(node, p) {
    if (!node) return {};
    return {
      [p]: link(node.linkURL),
      [`${p}Text`]: text(node['jcr:title']),
      [`${p}NewTab`]: text(LINK_TARGET(node.linkTarget)),
      [`${p}Icon`]: text(node.icon),
      [`${p}AccessibilityLabel`]: text(node.accessibilityLabel),
    };
  },
};

const pick = (node, names) => Object.fromEntries(names.map((n) => [n, text(node[n])]));

/** One converter per component: returns the blocks (HTML) of the node. */
const CONVERTERS = {
  title: (n) => [block('title', fieldRows(atoms.title(n)))],
  'simple-info': (n, ctx) => [
    block('simple-info', fieldRows(pick(n, ['columns', 'titleLevel', 'titleSize', 'margin', 'id']))
      .concat(fieldRows({
        greyBand: flag(n.greyBand),
        alignWithIcon: flag(n.alignWithIcon),
        equalSize: flag(n.equalSize),
      }))),
    ...children(n).filter(([, c]) => typeOf(c) === 'simple-info-card').map(([, c]) => block('simple-info-card', fieldRows({
      ...pick(c, ['title', 'alt', 'view', 'itemIcon', 'color', 'icon']),
      text: html(c.text),
      image: image(c.fileReference, ctx.origin),
      linkText: text(c['jcr:title']),
      link: link(c.linkURL),
      linkTarget: text(c.linkTarget),
    }))),
  ],
  'agrupacion-de-enlaces': (n) => [
    block('agrupacion-de-enlaces', fieldRows({
      ...pick(n, ['variant', 'listType', 'id', 'analyticsName', 'columns', 'docsColumns', 'anchorColumns',
        'anchorSpacing', 'spacing', 'boxBackground', 'titleSize', 'documentsTitle', 'updatesTitle', 'updatesLimit']),
      boxBorder: flag(n.boxBorder),
      greyBand: flag(n.greyBand),
      updatesRoot: link(n.updatesRoot),
      ...atoms.title(n.title),
    })),
    ...children(n).filter(([, c]) => typeOf(c) === 'enlace-card').map(([, c]) => block('enlace-card', fieldRows({
      ...pick(c, ['title', 'linkTarget', 'icon', 'colorModifier', 'detailIcon']),
      linkText: text(c['jcr:title']),
      link: link(c.linkURL),
      hiddenLinkText: flag(c.hiddenLinkText),
    }))),
  ],
  'destacado-simple': (n) => [block('destacado-simple', fieldRows({
    ...pick(n, ['titleLevel', 'titleSize', 'descriptor', 'icon', 'type', 'color', 'id']),
    title: html(n['jcr:title']) && `<p>${n['jcr:title']}</p>`,
    standfirst: html(n.standfirst),
    description: html(n.description),
    link: link(n.link),
  }))],
  'destacado-principal': (n, ctx) => [block('destacado-principal', fieldRows({
    ...pick(n, ['presentation', 'rotatingText', 'rotatingMode', 'rotatingSpeed', 'color', 'id']),
    padding: flag(n.padding),
    showClose: flag(n.showClose),
    ...atoms.title(n.title),
    ...atoms.image(n.image, 'image', ctx.origin),
    ...atoms.link(n.primaryLink, 'primaryLink'),
    ...atoms.link(n.secondaryLink, 'secondaryLink'),
  }))],
  'agrupacion-destacados': (n, ctx) => [
    block('agrupacion-destacados', fieldRows(pick(n, ['columns', 'id']))),
    ...children(n).filter(([, c]) => typeOf(c) === 'destacados-card').map(([, c]) => block('destacados-card', fieldRows({
      ...pick(c, ['titleLevel', 'titleSize', 'titleDescriptor', 'subtitle', 'description', 'linkStyle', 'linkText',
        'linkTarget', 'linkIcon', 'knowMoreStyle', 'knowMoreText', 'knowMoreTarget', 'knowMoreIcon', 'iconSet',
        'descriptor', 'icon', 'alt', 'color', 'appearance']),
      title: html(c['jcr:title']) && `<p>${c['jcr:title']}</p>`,
      showLine: flag(c.showLine),
      standfirst: html(c.standfirst),
      text: html(c.text),
      link: link(c.linkURL),
      knowMoreLink: link(c.knowMoreURL),
      image: image(c.fileReference, ctx.origin),
    }))),
  ],
  'lista-colores-numerada': (n) => [block('lista-colores-numerada', fieldRows({
    ...pick(n, ['layout', 'titleColor', 'titleSpacing', 'titleLevel', 'titleSize', 'list1Title', 'list1Color',
      'list2Title', 'list2Color', 'width', 'spacing', 'itemTitleLevel', 'itemTitleSize', 'id']),
    title: text(n['jcr:title'] || n.title),
  }).concat(['list1', 'list2'].flatMap((list) => children(n[`${list}Items`] || {})
    .map(([, item]) => row(text(list), text(item.title), html(item.text))))))],
  accordion: (n) => [block('accordion', fieldRows({
    ...pick(n, ['headingElement', 'id']),
    singleExpansion: flag(n.singleExpansion),
    expandedItems: text([].concat(n.expandedItems || []).map((name) => children(n).findIndex(([key]) => key === name) + 1).filter((i) => i > 0).join(',')),
    showMore: flag(styleClasses(n).includes('accordion--show-more')),
  }).concat(children(n).filter(([, c]) => c['cq:panelTitle'] || c['jcr:title']).map(([, c]) => {
    // a panel is a container of Text components (or a Text component): a rule separates them
    const texts = typeOf(c) === 'text' ? [c] : children(c).map(([, t]) => t);
    return row(text(c['cq:panelTitle'] || c['jcr:title']), texts.map((t) => html(t.text)).filter(Boolean).join('<hr>'));
  })))],
  'banner-imagen-de-fondo': (n, ctx) => [block('banner-imagen-de-fondo', fieldRows({
    ...pick(n, ['appearance', 'boxPosition', 'boxWidth', 'spacing', 'linkStyle', 'secondaryLinkStyle', 'id']),
    noContainer: flag(n.noContainer),
    ...atoms.title(n.title),
    ...atoms.text(n.standfirst, 'standfirst'),
    ...atoms.image(n.image, 'image', ctx.origin),
    ...atoms.link(n.primaryLink, 'primaryLink'),
    ...atoms.link(n.secondaryLink, 'secondaryLink'),
  }))],
  'banner-carousel-corporatif': (n, ctx) => [block('banner-carousel-corporatif', fieldRows({
    id: text(n.id),
    ...atoms.title(n.content?.title),
    ...atoms.text(n.content?.standfirst, 'standfirst'),
    ...atoms.text(n.content?.text, 'text'),
    ...atoms.link(n.content?.button, 'button'),
  }).concat(children(n).filter(([, c]) => typeOf(c) === 'image')
    .map(([, c]) => row(text('slide'), image(c.fileReference, ctx.origin), text(c.isDecorative === 'true' ? '' : c.alt)))))],
  'mapa-web': (n) => {
    const groupsHtml = (section) => children(section.groups || {}).map(([, g]) => {
      const title = g.title || '';
      const head = g.link ? `<p><a href="${esc(mapPath(g.link))}">${esc(title || mapPath(g.link))}</a></p>` : text(title);
      const links = children(g.links || {}).map(([, l]) => `<li>${l.link ? `<a href="${esc(mapPath(l.link))}">${esc(l.text || mapPath(l.link))}</a>` : esc(l.text)}</li>`).join('');
      return `${head}${links ? `<ul>${links}</ul>` : ''}`;
    }).join('');
    const extras = (section) => {
      const links = children(section.extraPages || {}).map(([, l]) => `<li><a href="${esc(mapPath(l.link))}">${esc(l.text || mapPath(l.link))}</a></li>`).join('');
      return links ? `<ul>${links}</ul>` : '';
    };
    return [block('mapa-web', fieldRows(pick(n, ['mode', 'titleLevel', 'titleSize', 'columns', 'id']))
      .concat(children(n.sections || {}).map(([, s]) => row(text('section'), text(s['jcr:title'] || s.title), text(s.lineColor), groupsHtml(s))))
      .concat(children(n.pageSections || {}).map(([, s]) => row(text('pages'), text(s['jcr:title'] || s.title), text(s.lineColor), link(s.parentPage), text(s.levels), extras(s)))))];
  },
  'agrupacion-destacados-imagen-animada': (n, ctx) => [
    block('agrupacion-destacados-imagen-animada', fieldRows({ fixedImage: flag(n.fixedImage), id: text(n.id) })),
    ...children(n).filter(([, c]) => typeOf(c) === 'destacados-imagen-animada-card').map(([, c]) => block('destacados-imagen-animada-card', fieldRows({
      ...pick(c, ['titleLevel', 'titleSize', 'subtitle', 'linkStyle', 'linkText', 'linkTarget', 'knowMoreStyle',
        'knowMoreText', 'knowMoreTarget', 'alt']),
      title: text(c['jcr:title']),
      text: html(c.text),
      link: link(c.linkURL),
      knowMoreLink: link(c.knowMoreURL),
      image: image(c.fileReference, ctx.origin),
    }))),
  ],
};

/** Sections of the page: the components of each container, in order. */
export function convertPage(content, ctx) {
  const sections = [];
  const walk = (node) => {
    let current = [];
    children(node).forEach(([, child]) => {
      const type = typeOf(child);
      if (CONVERTERS[type]) current.push(...CONVERTERS[type](child, ctx));
      else if (type === 'container') {
        if (current.length) sections.push(current);
        current = [];
        walk(child);
      }
    });
    if (current.length) sections.push(current);
  };
  // editable area of the cti-commons page templates
  // (the rest of root/container is template structure)
  walk(content.root?.container?.container || content.root || content);
  return sections;
}

export function toDocument(sections, metadata = {}) {
  const meta = Object.keys(metadata).length ? block('metadata', fieldRows(Object.fromEntries(Object.entries(metadata).map(([k, v]) => [k, text(v)])))) : '';
  return `<body><header></header><main>${sections.map((s, i) => `<div>${s.join('')}${i === sections.length - 1 ? meta : ''}</div>`).join('')}</main><footer></footer></body>\n`;
}

if (process.argv[1]?.endsWith('convert.mjs')) {
  const [origin, page, user] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
  if (option('map')) pathMap = option('map').split(',').map((m) => m.split('='));
  if (option('styles')) styleIds = JSON.parse(fs.readFileSync(option('styles'), 'utf8'));
  const headers = user ? { Authorization: `Basic ${Buffer.from(user).toString('base64')}` } : {};
  const resp = await fetch(`${origin}${page}/jcr:content.infinity.json`, { headers });
  if (!resp.ok) throw new Error(`${resp.status} ${page}`);
  const content = await resp.json();
  process.stdout.write(toDocument(convertPage(content, { origin }), { title: content['jcr:title'] }));
}

export const setOptions = (options) => {
  if (options.pathMap) pathMap = options.pathMap;
  if (options.styleIds) styleIds = options.styleIds;
};
