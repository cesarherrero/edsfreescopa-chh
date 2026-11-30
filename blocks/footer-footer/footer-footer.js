/*
 * Footer Footer: port of cti-commons/components/footer-footer (bottom band of the footer: OpenText
 * "Copyright Bankinter", "Social Networks Footer"). The author picks the colour; the markup of the
 * live comes from it and the content: grey without networks (.footer .footer_bottom, bankinter.lu),
 * grey with networks (.footer-gray .footer__links-social), light grey (.footer-blog-bottom).
 * Rows: "field | value" (color, copyright) and "social | network | link | text | target" rows.
 */
import {
  cellHref, cellText, el, oneOf, readBlock, spaced, tracking,
} from '../../scripts/cti-commons.js';

const FIELDS = ['color', 'copyright'];
const NETWORKS = {
  facebook_32: 'Facebook',
  linkedin_32: 'LinkedIn',
  youtube_32: 'YouTube',
  twitter_32: 'X',
  'telegram-16': 'Telegram',
  'instagram-16': 'Instagram',
  'tiktok-16': 'TikTok',
  blog_32: 'Blog',
  'whatsapp-16': 'WhatsApp',
};

function readSocialLinks(rows) {
  return rows.map(([networkCell, linkCell, textCell, targetCell]) => {
    const network = cellText(networkCell);
    const url = cellHref(linkCell);
    if (!url || !NETWORKS[network]) return null;
    return {
      icon: network,
      url,
      text: cellText(textCell) || NETWORKS[network],
      newWindow: cellText(targetCell) !== '_self',
      tracking: tracking(NETWORKS[network]),
    };
  }).filter(Boolean);
}

function socialLink(link, className) {
  return el(
    'a',
    {
      href: link.url,
      class: className,
      target: link.newWindow ? '_blank' : '_self',
      rel: link.newWindow ? 'nofollow noopener' : 'nofollow',
      'data-track': 'true',
      'data-type': 'enlace',
      'data-position': 'pie',
      'data-element': link.tracking,
    },
    el('span', { 'aria-hidden': 'true', class: `icon icon--${link.icon} icon--24` }),
    el('span', { class: 'sr-only' }, link.text),
  );
}

export default function decorate(block) {
  const { cells, lists } = readBlock(block, FIELDS, ['social']);
  const color = oneOf(cellText(cells.color), ['grey', 'light-grey'], 'grey');
  const copyright = cellText(cells.copyright);
  const social = readSocialLinks(lists.social);
  block.textContent = '';
  if (!copyright && !social.length) return;

  if (color === 'light-grey') {
    block.append(el('div', { class: 'footer-blog' }, el('div', { class: 'footer-blog-bottom' }, el('div', { class: 'container' }, el(
      'div',
      { class: 'row justify-content-between footer-blog-bottom__container' },
      el('div', { class: 'copyright col-12 col-md-6 text-center text-md-left text-uppercase' }, copyright),
      social.length ? el('ul', { class: 'col-12 col-md-6 social-menu text-center text-md-right' }, spaced(social.map((link) => el(
        'li',
        { class: 'social-menu__item' },
        socialLink(link, 'social-menu__item-link'),
      )))) : null,
    )))));
  } else if (social.length) {
    block.append(el('div', { class: 'footer-gray' }, el('div', { class: 'footer__links-social' }, el('div', { class: 'container' }, el(
      'div',
      { class: 'row justify-content-between no-gutters align-items-center' },
      el('div', { class: 'col-12 col-md-6 footer__links-social-copyright order-1 order-md-0 text-uppercase' }, copyright),
      el('ul', { class: 'col-12 col-md-6 social_menu text-center text-md-right' }, spaced(social.map((link) => el('li', {}, socialLink(link, ''))))),
    )))));
  } else {
    block.append(el('div', { class: 'footer' }, el('div', { class: 'footer_bottom' }, el('div', { class: 'container' }, el(
      'div',
      { class: 'row justify-content-between' },
      el('div', { class: 'copyright col-12 col-md-6 text-center text-md-left text-uppercase' }, copyright),
    )))));
  }
}
