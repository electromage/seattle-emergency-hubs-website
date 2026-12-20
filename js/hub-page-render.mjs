/**
 * Renders a hub page's content (content/hub-pages/<slug>.md front matter) to
 * the HTML inside <main>.
 *
 * Shared on purpose: tools/build-hub-pages.mjs uses it to write hubs/<slug>.html
 * at deploy time, and admin/preview.mjs uses it for the CMS's live preview, so
 * what an editor sees while typing is exactly what gets published.
 *
 * Section types and their options are declared for editors in admin/config.yml
 * (the hub_pages collection). Add a type in both places, plus its CSS in
 * css/style.css under "Hub page sections".
 */

export const SECTION_TYPES = ['text', 'imageText', 'cards', 'cta', 'gallery'];
export const BACKGROUNDS = ['none', 'blue', 'green', 'yellow'];
const BUTTON_STYLES = ['primary', 'secondary', 'outline'];

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/* Links and image paths come from editors: allow web, mail, phone and
   relative addresses, and drop anything else (javascript:, data:, ...). */
export function safeUrl(url) {
  const u = String(url ?? '').trim();
  if (!u) return '';
  if (/^(https?:|mailto:|tel:)/i.test(u) || /^[/#.?]/.test(u) || !/^[a-z][a-z0-9+.-]*:/i.test(u)) return u;
  return '';
}

/* Off-site links open in a new tab, like the rest of the site. */
function externalLinksInNewTab(html) {
  return html.replace(/<a href="(https?:\/\/[^"]*)"(?![^>]*target=)/gi,
    '<a href="$1" target="_blank" rel="noopener noreferrer"');
}

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

/**
 * @param {object} page      the page's fields (title, serving, details, sections)
 * @param {object} opts
 * @param {(md: string) => string} opts.markdown  markdown to HTML
 * @param {(path: string) => string} [opts.asset] maps an image path to a URL
 *        the browser can load (the CMS preview needs this for new uploads)
 */
export function renderHubMain(page, { markdown, asset = (p) => p }) {
  const md = (text) => (text ? externalLinksInNewTab(markdown(String(text))) : '');
  const img = (path) => escapeHtml(safeUrl(asset(String(path ?? ''))));

  // Section headings get an id from their text, so a page can link to its own sections (#get-involved).
  const anchor = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const heading = (text, tag = 'h2') => (text
    ? `<${tag}${tag === 'h2' && anchor(text) ? ` id="${anchor(text)}"` : ''}>${escapeHtml(text)}</${tag}>` : '');

  const buttons = (list) => {
    const items = (list || [])
      .filter((b) => b && b.label && safeUrl(b.url))
      .map((b) => `<a href="${escapeHtml(safeUrl(b.url))}" class="btn btn-${pick(b.style, BUTTON_STYLES, 'primary')}">${escapeHtml(b.label)}</a>`);
    return items.length ? `<p class="hub-section-buttons">${items.join(' ')}</p>` : '';
  };

  const renderers = {
    text: (s) => `${heading(s.heading)}${md(s.body)}`,

    imageText: (s) => {
      const side = pick(s.imageSide, ['left', 'right'], 'right');
      const figure = s.image
        ? `<figure class="hub-image-text-media"><img src="${img(s.image)}" alt="${escapeHtml(s.imageAlt)}" loading="lazy" /></figure>`
        : '';
      return `<div class="hub-image-text hub-image-text--${side}">${figure}<div class="hub-image-text-body">${heading(s.heading)}${md(s.body)}</div></div>`;
    },

    cards: (s) => {
      const cards = (s.cards || []).filter(Boolean).map((card) => {
        const link = card.linkLabel && safeUrl(card.linkUrl)
          ? `<a class="hub-tile-link" href="${escapeHtml(safeUrl(card.linkUrl))}">${escapeHtml(card.linkLabel)} &rarr;</a>`
          : '';
        const icon = card.icon ? `<span class="hub-tile-icon" aria-hidden="true">${escapeHtml(card.icon)}</span>` : '';
        return `<div class="hub-tile">${icon}${heading(card.title, 'h3')}${md(card.text)}${link}</div>`;
      });
      return `${heading(s.heading)}${md(s.intro)}<div class="hub-tile-grid">${cards.join('')}</div>`;
    },

    cta: (s) => `<div class="hub-cta">${heading(s.heading)}${md(s.body)}${buttons(s.buttons)}</div>`,

    gallery: (s) => {
      const figures = (s.images || []).filter((i) => i && i.image).map((i) =>
        `<figure class="hub-gallery-item"><img src="${img(i.image)}" alt="${escapeHtml(i.alt)}" loading="lazy" />${
          i.caption ? `<figcaption>${escapeHtml(i.caption)}</figcaption>` : ''}</figure>`);
      return `${heading(s.heading)}${md(s.intro)}<div class="hub-gallery">${figures.join('')}</div>`;
    },
  };

  const sections = (page.sections || []).filter(Boolean).map((s) => {
    const type = s.type;
    if (!renderers[type]) return '';
    const bg = pick(s.background, BACKGROUNDS, 'none');
    return `      <section class="hub-section hub-section--${type} hub-bg--${bg}">\n        ${renderers[type](s)}\n      </section>`;
  });

  const details = (page.details || []).filter((d) => d && (d.label || d.value)).map((d) =>
    `        <div class="hub-info-item">\n          <div class="label">${escapeHtml(d.label)}</div>\n          <div class="value">${escapeHtml(d.value)}</div>\n        </div>`);

  return `
    <a href="index.html" class="back-link">&larr; All Hubs</a>

    <div class="hub-detail">
      <h1>${escapeHtml(page.title)}</h1>
${page.serving ? `      <p class="post-meta hub-serving">${escapeHtml(page.serving)}</p>\n` : ''}${details.length ? `      <div class="hub-info-grid">\n${details.join('\n')}\n      </div>\n` : ''}
${sections.join('\n\n')}
    </div>
`;
}
