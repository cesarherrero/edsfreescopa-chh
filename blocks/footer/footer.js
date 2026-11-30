/*
 * Footer: the equivalent of the footer experience fragment of the AEM page template. Loads the
 * footer document (metadata "footer", else <language root>/footer) and renders its blocks (Footer
 * Simple, Footer Footer...) as AEM renders the fragment.
 */
import { getMetadata, loadCSS } from '../../scripts/aem.js';
import { getLanguageRoot } from '../../scripts/cti-commons.js';
import { loadFragment } from '../fragment/fragment.js';
import { getRootPath } from '../../scripts/scripts.js';

// same order as in the AEM site CSS, whatever the order of the blocks in the footer document
const CSS_ORDER = ['footer-footer', 'footer-simple'];

export default async function decorate(block) {
  CSS_ORDER.forEach((name) => loadCSS(`${window.hlx.codeBasePath}/blocks/${name}/${name}.css`));
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta
    ? new URL(footerMeta, window.location).pathname
    : `${getLanguageRoot() || getRootPath()}/footer`;
  const fragment = await loadFragment(footerPath);

  block.textContent = '';
  // the legacy .footer rules belong to the white footer inside, not to the block element
  block.classList.remove('footer');
  block.classList.add('cmp-experiencefragment', 'cmp-experiencefragment--footer');
  if (fragment) block.append(...fragment.childNodes);
}
