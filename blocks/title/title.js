/*
 * Title: port of cti-commons/components/title (Core Title v3 proxy rendered with the Title atom,
 * legacy .section-heading). Fields of the atom (title, titleType, titleLevel, titleDescriptor...)
 * and the Style System of its policy (titleVariant, titleLineColor) on the block, the AEM wrapper.
 * Without title it shows the page title, as Core.
 */
import { getMetadata } from '../../scripts/aem.js';
import { readBlock } from '../../scripts/cti-commons.js';
import {
  ATOM_FIELDS, LEVELS, SIZES, TITLE_LINE_COLORS, TITLE_VARIANTS, fields, titleTemplate,
} from '../../scripts/cti-atoms.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  const { cells } = readBlock(block, ATOM_FIELDS.title());
  const f = fields(cells);
  const heading = titleTemplate({
    title: f.rich('title', true) || getMetadata('og:title') || document.title,
    titleLevel: f.oneOf('titleLevel', LEVELS, '2'),
    titleSize: f.oneOf('titleType', SIZES, ''),
    descriptor: f.value('titleDescriptor'),
    descriptorLevel: f.oneOf('titleDescriptorLevel', [...LEVELS, 'p'], '1'),
    descriptorSize: f.oneOf('titleDescriptorSize', SIZES, 'h6'),
    subtitle: f.rich('titleSubtitle'),
    standfirst: f.rich('titleStandfirst'),
    showLine: f.flag('titleShowLine'),
    id: f.value('titleId'),
  });
  if (cells.title) moveInstrumentation(cells.title, heading);
  [f.oneOf('titleVariant', TITLE_VARIANTS, ''), f.oneOf('titleLineColor', TITLE_LINE_COLORS, '')]
    .filter(Boolean).forEach((name) => block.classList.add(name));
  block.replaceChildren(heading);
}
