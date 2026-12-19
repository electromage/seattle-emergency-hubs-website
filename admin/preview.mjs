/**
 * Live previews for the CMS. Decap's default preview is a plain list of the
 * fields; these render the real page with the site's own styles instead.
 *
 * Hub pages use js/hub-page-render.mjs, the same renderer the build uses
 * (tools/build-hub-pages.mjs), so the preview is the published page.
 */
import { renderHubMain } from '../js/hub-page-render.mjs';

const { CMS, createClass, h, marked } = window;

CMS.registerPreviewStyle('../css/style.css');
CMS.registerPreviewStyle('../css/themes.css');

const HubPagePreview = createClass({
  render() {
    const data = this.props.entry.get('data').toJS();
    const html = renderHubMain(data, {
      markdown: (md) => marked.parse(md),
      // Freshly uploaded images aren't on the site yet; Decap serves them from memory.
      asset: (path) => {
        const proxy = path && this.props.getAsset(path);
        return proxy ? proxy.toString() : path;
      },
    });
    return h('main', { id: 'main-content', dangerouslySetInnerHTML: { __html: html } });
  },
});

CMS.registerPreviewTemplate('hub_pages', HubPagePreview);
