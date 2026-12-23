/**
 * Seattle Emergency Hubs – Hubs menu and All Hubs directory
 *
 * Both come from content/hub-index.json, which `npm run build:hubs`
 * (tools/build-hub-pages.mjs) generates on every deploy:
 *
 *   pages    → the Hubs dropdown: every hub that has a page in hubs/
 *   sectors  → the All Hubs tiles (hubs/index.html): every hub on the
 *              NeighborLink Map (data/hubs.kml), grouped by sector
 *
 * Nothing here is edited by hand: add a hub page and it joins the menu; update
 * the map (`npm run update:hubs`) and the directory follows.
 *
 * Loaded before components.js so SEHHubs is ready when the header is injected.
 */
(function () {
  'use strict';

  // Path prefix derived from this script's own src, matching components.js.
  const src = (document.currentScript && document.currentScript.getAttribute('src')) || '';
  const prefix = src.replace('js/hubs.js', '');

  const CAPTAIN_EMAIL = 'info@seattleemergencyhubs.org';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let cache = null;

  /** Fetches and caches content/hub-index.json. */
  function load() {
    if (cache) return cache;
    cache = fetch(prefix + 'content/hub-index.json')
      .then(function (response) {
        if (!response.ok) throw new Error('Could not load the hub list.');
        return response.json();
      })
      .then(function (data) {
        return {
          pages: Array.isArray(data.pages) ? data.pages : [],
          sectors: Array.isArray(data.sectors) ? data.sectors : [],
        };
      });
    return cache;
  }

  /* ===== All Hubs directory (hubs/index.html) ===== */

  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function contactLine(label, html) {
    return html ? `<div class="hub-dir-row"><dt>${label}</dt><dd>${html}</dd></div>` : '';
  }

  function renderTile(hub) {
    const name = escapeHtml(hub.name);
    const title = hub.page
      ? `<a href="${escapeHtml(prefix + 'hubs/' + hub.page)}">${name}</a>`
      : name;
    const where = [hub.address, hub.note].filter(Boolean).map(escapeHtml).join(' · ');

    if (!hub.active) {
      const subject = encodeURIComponent(`I'd like to be the captain of ${hub.name}`);
      return `<article class="hub-dir-tile is-inactive">
          <h3>${title}</h3>
          ${where ? `<p class="hub-dir-where">${where}</p>` : ''}
          <p class="hub-dir-status">No active volunteer team yet. This hub needs a captain.</p>
          <a class="btn hub-dir-cta" href="mailto:${CAPTAIN_EMAIL}?subject=${subject}">Become this hub's captain</a>
        </article>`;
    }

    const email = hub.email
      ? `<a href="mailto:${escapeHtml(hub.email)}">${escapeHtml(hub.email)}</a>` : '';
    const phone = hub.phone
      ? `<a href="tel:${escapeHtml(hub.phone.replace(/[^\d+]/g, ''))}">${escapeHtml(hub.phone)}</a>` : '';
    const site = hub.website
      ? `<a href="${escapeHtml(hub.website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hub.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '';
    const page = hub.page
      ? `<a class="hub-dir-page" href="${escapeHtml(prefix + 'hubs/' + hub.page)}">Hub page &rarr;</a>` : '';

    return `<article class="hub-dir-tile is-active">
        <h3>${title}</h3>
        ${where ? `<p class="hub-dir-where">${where}</p>` : ''}
        <dl class="hub-dir-contact">
          ${contactLine('Captain', hub.captain ? escapeHtml(hub.captain) : '<span class="hub-dir-none">Not listed</span>')}
          ${contactLine('Email', email)}
          ${contactLine('Phone', phone)}
          ${contactLine('Website', site)}
        </dl>
        ${page}
      </article>`;
  }

  function renderCards() {
    const root = document.getElementById('hubs-grid');
    if (!root) return;

    load()
      .then(function (data) {
        const sectors = data.sectors.filter((s) => s.hubs && s.hubs.length);
        if (!sectors.length) {
          root.innerHTML = '<p>No hubs are listed yet. Check back soon.</p>';
          return;
        }
        const all = sectors.flatMap((s) => s.hubs);
        const open = all.filter((h) => !h.active).length;

        const summary = `<p class="hub-dir-summary"><strong>${all.length} hubs</strong> across Seattle:
            <span class="hub-dir-key is-active">${all.length - open} active</span>
            <span class="hub-dir-key is-inactive">${open} need a captain</span></p>
          <nav class="hub-dir-jump" aria-label="Jump to a sector">${sectors.map((s) =>
            `<a href="#sector-${slug(s.name)}">${escapeHtml(s.name)}</a>`).join('')}</nav>`;

        const groups = sectors.map((s) =>
          `<section class="hub-dir-sector" id="sector-${slug(s.name)}" aria-labelledby="sector-${slug(s.name)}-h">
            <h2 id="sector-${slug(s.name)}-h">${escapeHtml(s.name)} <span class="hub-dir-count">${s.hubs.length} hubs</span></h2>
            <div class="hub-dir-grid">${s.hubs.map(renderTile).join('')}</div>
          </section>`);

        root.innerHTML = summary + groups.join('');
      })
      .catch(function () {
        root.innerHTML = '<p>We could not load the hub list right now. ' +
          'Please try again later, or use the <a href="' + prefix +
          'hub-finder.html">Hub Finder</a>.</p>';
      });
  }

  /* ===== Nav dropdown (injected by components.js) ===== */

  /**
   * Appends one <li> per hub page to the Hubs dropdown. The "All Hubs" link is
   * already in the static markup, so a failed fetch still leaves working
   * navigation rather than an empty menu.
   */
  function populateNav() {
    const menu = document.querySelector('.dropdown-menu[data-hub-menu]');
    if (!menu) return;

    load()
      .then(function (data) {
        const items = data.pages.map((p) =>
          `<li><a href="${escapeHtml(prefix + 'hubs/' + p.slug + '.html')}">${escapeHtml(p.short || p.name)}</a></li>`);
        menu.insertAdjacentHTML('beforeend', items.join(''));
      })
      .catch(function () {
        // Leave the "All Hubs" fallback link in place.
      });
  }

  window.SEHHubs = { load: load, populateNav: populateNav, renderCards: renderCards };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderCards);
  } else {
    renderCards();
  }

})();
