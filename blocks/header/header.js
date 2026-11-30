/*
 * Header: the equivalent of the header experience fragment of the AEM page template. Loads the nav
 * document (metadata "nav", else <language root>/nav) and renders its blocks (Header Tools, Header
 * Navigation...) as AEM renders the fragment; then the Breadcrumb when the page metadata
 * "breadcrumbs" is true (breadcrumb slot of the template).
 */
import {
  buildBlock, decorateBlock, getMetadata, loadBlock, loadCSS,
} from '../../scripts/aem.js';
import { getLanguageRoot } from '../../scripts/cti-commons.js';
import { loadFragment } from '../fragment/fragment.js';
import { getRootPath } from '../../scripts/scripts.js';

// same order as in the AEM site CSS, whatever the order of the blocks in the nav document
const CSS_ORDER = ['header-navigation', 'header-tools', 'breadcrumb'];

export default async function decorate(block) {
  CSS_ORDER.forEach((name) => loadCSS(`${window.hlx.codeBasePath}/blocks/${name}/${name}.css`));
  const navMeta = getMetadata('nav');
  const navPath = navMeta
    ? new URL(navMeta, window.location).pathname
    : `${getLanguageRoot() || getRootPath()}/nav`;
  const fragment = await loadFragment(navPath);

  block.textContent = '';
  block.classList.add('cmp-experiencefragment', 'cmp-experiencefragment--header');
  if (fragment) block.append(...fragment.childNodes);

  if (getMetadata('breadcrumbs').toLowerCase() === 'true') {
    const wrapper = document.createElement('div');
    const breadcrumb = buildBlock('breadcrumb', '');
    wrapper.append(breadcrumb);
    block.append(wrapper);
    decorateBlock(breadcrumb);
    await loadBlock(breadcrumb);
  }
}
