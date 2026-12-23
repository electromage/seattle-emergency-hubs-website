/**
 * Seattle Emergency Hubs – Shared Components
 * Injects the common site header and footer into every page.
 *
 * Each page includes this script with a relative src:
 *   Root pages    → src="js/components.js"
 *   Sub-dir pages → src="../js/components.js"
 *
 * The prefix ('', or '../') is derived from the script's own src attribute
 * so that all internal links resolve correctly regardless of directory depth.
 */
(function () {
  'use strict';

  // Determine the path prefix from this script's src attribute.
  const src = (document.currentScript && document.currentScript.getAttribute('src')) || '';
  const prefix = src.replace('js/components.js', '');

  /* ===== Site notice ===== */
  const siteNoticeHTML = `<div class="site-notice" role="note" aria-label="New website notice">
  <span class="site-notice-label">New</span>
  <span class="site-notice-text">Welcome to our new website! We're still working on it, so some pages may be incomplete. Spot a problem? <a href="${prefix}contact.html">Let us know</a>.</span>
</div>`;

  /* ===== Header ===== */
  const headerHTML = `<header class="site-header" role="banner">
  <div class="header-inner">

    <div class="site-branding">
      <a href="${prefix}index.html" class="logo-link" aria-label="Seattle Emergency Hubs home">
        <img src="${prefix}images/brand-guide/seh-logos/SEH-Logo-RGB-small.png"
             data-src-light="${prefix}images/brand-guide/seh-logos/SEH-Logo-RGB-small.png"
             data-src-dark="${prefix}images/brand-guide/seh-logos/SEH-Logo-RGB-Inverse-small.png"
             alt="Seattle Emergency Hubs logo" class="site-logo" id="site-logo" />
      </a>
    </div>

    <button class="nav-toggle" id="nav-toggle"
            aria-controls="site-nav" aria-expanded="false"
            aria-label="Toggle navigation">
      <span></span><span></span><span></span>
    </button>

    <nav class="site-nav" id="site-nav" aria-label="Main navigation">
      <ul class="nav-list" role="list">

        <li>
          <a href="${prefix}about.html">About</a>
        </li>

        <li>
          <a href="${prefix}calendar.html">Calendar</a>
        </li>

        <li>
          <a href="${prefix}map.html">Map</a>
        </li>

        <li class="nav-hubs">
          <button class="dropdown-btn" aria-haspopup="true" aria-expanded="false">
            Hubs <span class="caret" aria-hidden="true">▾</span>
          </button>
          <!-- Hub pages are appended from content/hub-index.json by js/hubs.js.
               "All Hubs" stays static so the menu still works if that fetch fails. -->
          <ul class="dropdown-menu" role="list" data-hub-menu>
            <li><a href="${prefix}hubs/index.html">All Hubs</a></li>
          </ul>
        </li>

        <li>
          <a href="${prefix}resources.html">Resources</a>
        </li>

        <li>
          <a href="${prefix}contact.html">Contact</a>
        </li>

      </ul>
    </nav>

    <button class="theme-toggle" id="theme-toggle" aria-label="Switch to dark mode" title="Toggle dark/light mode">🌙</button>

  </div>
</header>`;

  /* ===== Footer ===== */
  const footerHTML = `<footer class="site-footer" role="contentinfo">
  <div class="footer-inner">

    <div class="footer-cta">

      <div class="footer-cta-card">
        <h3>📬 Join Our Mailing List</h3>
        <p>Stay informed about events, training opportunities, and emergency preparedness tips delivered to your inbox.</p>
        <a href="https://readyseattle.us9.list-manage.com/subscribe?u=15c317f52899487470ba6529b&id=35244fe1fc" class="btn-footer btn-mail" target="_blank" rel="noopener noreferrer">
          Subscribe Now
        </a>
      </div>

      <div class="footer-cta-card">
        <h3>💛 Donate</h3>
        <p>Support Seattle Emergency Hubs through our fiscal sponsor, the Seattle Parks Foundation. Your gift funds training, supplies, and outreach.</p>
        <a href="https://give.seattleparksfoundation.org/campaign/755259/donate" class="btn-footer btn-donate" target="_blank" rel="noopener noreferrer">
          Donate via Seattle Parks Foundation
        </a>
      </div>

    </div><!-- /.footer-cta -->

    <div class="footer-bottom">
      <span>&copy; 2026 Seattle Emergency Hubs. All rights reserved.</span>
      <nav aria-label="Footer navigation" class="footer-links">
        <a href="${prefix}index.html">Blog</a>
        <a href="${prefix}calendar.html">Calendar</a>
        <a href="${prefix}map.html">Neighborlink Map</a>
        <a href="${prefix}hub-finder.html">Hub Finder</a>
        <a href="${prefix}hubs/index.html">Hubs</a>
        <a href="${prefix}resources.html">Resources</a>
        <a href="${prefix}start-a-hub.html">Start a Hub</a>
        <a href="${prefix}about.html">About Us</a>
        <a href="${prefix}contact.html">Contact</a>
        <a href="${prefix}branding.html">Brand Assets</a>
        <a href="https://www.youtube.com/c/SeattleemergencyhubsOrg2015" target="_blank" rel="noopener noreferrer">YouTube</a>
      </nav>
    </div>

  </div>
</footer>`;

  /* ===== Inject ===== */
  const headerEl = document.getElementById('site-header-placeholder');
  if (headerEl) {
    headerEl.insertAdjacentHTML('beforebegin', siteNoticeHTML);
    headerEl.outerHTML = headerHTML;

    // Fill the Hubs dropdown from the registry, now that the menu is in the DOM.
    if (window.SEHHubs) window.SEHHubs.populateNav();
  }

  const footerEl = document.getElementById('site-footer-placeholder');
  if (footerEl) footerEl.outerHTML = footerHTML;

})();
