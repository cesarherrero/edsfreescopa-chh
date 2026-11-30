/* eslint-env node */
/* eslint-disable import/no-dynamic-require, global-require, no-console */
/*
 * Regenerates the cti-commons styles from aem-cti-commons/ui.frontend (same Sass, autoprefixer
 * and cssnano as its webpack prod build): site CSS into styles/cti-commons, the CSS of each ported
 * component into its block (BLOCKS, left out of the site CSS).
 * Usage: node tools/cti-commons-styles/build.js <path to aem-cti-commons/ui.frontend>
 * styles/cti-commons/css/base.min.css is the clientlib-base CSS (Core Components) served by AEM.
 */
const path = require('path');
const fs = require('fs');

const FE = path.resolve(process.argv[2] || '');
const SRC = `${FE}/src/main/webpack`;
const SITE = `${SRC}/site`;
const EDS = path.resolve(__dirname, '../..');
// EDS block <- cti-commons components (ui.frontend/src/main/webpack/components/<name>/_<name>.scss)
const BLOCKS = {
  'content-block': ['content-block'],
  'header-navigation': ['header-navigation', 'header-navigation-item'],
  'header-tools': ['header-tools'],
  breadcrumb: ['breadcrumb'],
  'footer-footer': ['footer-footer'],
  'footer-simple': ['footer-simple'],
  accordion: ['_accordion'],
  'banner-imagen-de-fondo': ['banner-imagen-de-fondo'],
  'mapa-web': ['mapa-web'],
  'simple-info': ['simple-info'],
  // their SCSS stays in the site CSS: it also styles legacy classes other components use
  // (.featured-box, .content-box, .content-block--corporate, .list--ordered, .content-swap...)
  'agrupacion-de-enlaces': [],
  'agrupacion-destacados': [],
  'banner-carousel-corporatif': [],
  'destacado-principal': [],
  'destacado-simple': [],
  'lista-colores-numerada': [],
  // atoms (title) and cards: their styles are in the site CSS or in the CSS of their group
  title: [],
  'agrupacion-destacados-imagen-animada': [],
  'destacados-card': [],
  'destacados-imagen-animada-card': [],
  'enlace-card': [],
  'simple-info-card': [],
};
const scssOf = (name) => (name.startsWith('_') ? `../components/${name}.scss` : `../components/${name}/_${name}.scss`);
const BLOCK_FILES = Object.values(BLOCKS).flat().map(scssOf);
const EDS_RULES = {
  'content-block': `
/* EDS equivalent of the rule above (the AEM grid wrapper is the section, the component wrapper is the block wrapper) */
.section > .content-block-wrapper:first-child > .content-block > .content-block.row:not(.content-block--corporate) {
  margin-top: 40px;
}
`,
  'mapa-web': `
/* EDS equivalent of the row of Mapa Web above (the AEM grid column is the block wrapper, floated as the column) */
.section:has(> .mapa-web-wrapper) {
  display: flow-root;
}

.section > .mapa-web-wrapper + :not(.mapa-web-wrapper) {
  clear: both;
}

@media (width >= 768px) {
  .section > .mapa-web-wrapper:has(.mapa-web--row-2, .mapa-web--row-3, .mapa-web--row-4) {
    float: left;
    width: 50%;
  }

  .section > .mapa-web-wrapper:has(.mapa-web--row-2, .mapa-web--row-3, .mapa-web--row-4) > .mapa-web > .mapa-web {
    padding-right: 32px;
  }

  .section > .mapa-web-wrapper:has(.mapa-web--row-start-md) {
    clear: left;
  }
}

@media (width >= 992px) {
  .section > .mapa-web-wrapper:has(.mapa-web--row-3) {
    width: calc(100% / 3);
  }

  .section > .mapa-web-wrapper:has(.mapa-web--row-4) {
    width: 25%;
  }

  .section > .mapa-web-wrapper:has(.mapa-web--row-start-md) {
    clear: none;
  }

  .section > .mapa-web-wrapper:has(.mapa-web--row-start-lg) {
    clear: left;
  }
}
`,
};

if (!fs.existsSync(`${SITE}/main.scss`)) throw new Error(`Not an aem-cti-commons ui.frontend: ${FE}`);

const req = (m) => require(`${FE}/node_modules/${m}`);
const sass = req('sass');
const glob = req('glob');
const postcss7 = req('postcss-loader/node_modules/postcss');
const autoprefixer = req('autoprefixer');
const postcss8 = req('postcss');
const cssnano = req('cssnano');

// same order as site/main.scss (glob-import-loader expands the globs with glob.sync)
const components = glob.sync('../components/**/*.scss', { cwd: SITE });
const styles = glob.sync('./styles/*.scss', { cwd: SITE });
const imp = (list) => list.map((f) => `@import '${path.resolve(SITE, f)}';`).join('\n');
const siteEntry = [
  "@import 'variables';", "@import 'fonts';", "@import 'base';", "@import '../legacy/clv-wem-bk';",
  imp(components.filter((f) => !BLOCK_FILES.includes(f))), imp(styles),
].join('\n');

const compile = (data) => sass.compileString(data, {
  loadPaths: [SITE],
  url: new URL(`file://${SITE}/main.scss`),
  quietDeps: true,
  logger: sass.Logger.silent,
}).css;
const prefix = async (css) => (await postcss7([autoprefixer({ overrideBrowserslist: ['last 2 version', '> 1%'] })])
  .process(css, { from: undefined })).css;
const minify = async (css) => (await postcss8([cssnano({
  preset: ['default', {
    calc: true,
    convertValues: true,
    discardComments: { removeAll: true },
    discardDuplicates: true,
    discardEmpty: true,
    mergeRules: true,
    normalizeCharset: true,
    reduceInitial: true,
    svgo: true,
  }],
})]).process(css, { from: undefined })).css;

// Rules of `withCss` missing in `baseCss` (only their new selectors), for SCSS that needs the
// legacy context to compile (@extend .h1): it is compiled with the site and the site rules dropped.
function onlyNew(withCss, baseCss) {
  const context = (node) => {
    const parts = [];
    for (let p = node.parent; p && p.type !== 'root'; p = p.parent) parts.unshift(`@${p.name} ${p.params}`);
    return parts.join('|');
  };
  const key = (rule) => `${context(rule)}{${rule.nodes.map((n) => n.toString()).join(';')}`;
  const inKeyframes = (rule) => rule.parent.type === 'atrule' && /keyframes$/.test(rule.parent.name);
  const base = new Map();
  const baseAtRules = new Set();
  const baseRoot = postcss8.parse(baseCss);
  baseRoot.walkRules((rule) => {
    if (inKeyframes(rule)) return;
    const known = base.get(key(rule)) || new Set();
    rule.selectors.forEach((s) => known.add(s));
    base.set(key(rule), known);
  });
  baseRoot.walkAtRules(/keyframes$|font-face/, (at) => baseAtRules.add(at.toString()));
  const out = postcss8.root();
  const withRoot = postcss8.parse(withCss);
  withRoot.walkAtRules(/keyframes$|font-face/, (at) => {
    if (!baseAtRules.has(at.toString())) out.append(at.clone());
  });
  withRoot.walkRules((rule) => {
    if (inKeyframes(rule)) return;
    const known = base.get(key(rule)) || new Set();
    const selectors = rule.selectors.filter((s) => !known.has(s));
    if (!selectors.length) return;
    let node = rule.clone({ selectors });
    for (let p = rule.parent; p && p.type !== 'root'; p = p.parent) node = p.clone({ nodes: [] }).append(node);
    out.append(node);
  });
  return out.toString();
}

(async () => {
  const out = `${EDS}/styles/cti-commons`;
  fs.mkdirSync(`${out}/css`, { recursive: true });
  fs.rmSync(`${out}/resources`, { recursive: true, force: true });
  fs.cpSync(`${SRC}/resources`, `${out}/resources`, { recursive: true, filter: (f) => !f.endsWith('.gitkeep') });

  fs.writeFileSync(`${out}/css/site.min.css`, await minify(await prefix(compile(siteEntry))));

  let siteCss;
  const blocks = Object.entries(BLOCKS).map(async ([block, names]) => {
    let compiled;
    try {
      compiled = compile(imp(names.map(scssOf)));
    } catch (e) {
      siteCss = siteCss || compile(siteEntry);
      compiled = onlyNew(compile(`${siteEntry}\n${imp(names.map(scssOf))}`), siteCss);
    }
    const css = (await prefix(compiled))
      .replace(/url\(\.\.\/resources\//g, 'url(/styles/cti-commons/resources/');
    const sources = names.map((n) => scssOf(n).replace('../', '')).join(', ') || 'no component SCSS';
    fs.writeFileSync(
      `${EDS}/blocks/${block}/${block}.css`,
      `/* stylelint-disable */\n/* Generated by tools/cti-commons-styles/build.js from ${sources}. */\n${css}${EDS_RULES[block] || ''}`,
    );
  });
  await Promise.all(blocks);
  console.log('cti-commons styles generated');
})();
