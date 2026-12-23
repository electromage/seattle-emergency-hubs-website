# seattle-emergency-hubs-website

## The content manager (CMS)

Editors use the Decap CMS at `/admin/` to change the site without touching code. It covers:

- **Hub Pages**: each hub's own page, built from sections (see "Hub pages in the CMS" below). Every hub page appears in the Hubs menu automatically.
- **Blog Posts**: one markdown file per post in `content/posts/`. The build (`npm run build:blog`) turns each into `blog/<slug>.html` and rebuilds `content/posts.json`, which feeds the home page, newest first.
- **Brand Assets**: the brand guide and member photo library.

When an editor publishes, the CMS commits the change to `main` on GitHub, and Netlify rebuilds and deploys the site, usually within a minute or two.

### How sign-in works

Editors sign in with **Netlify Identity** (an email and password, or Google if you turn that on), and the CMS saves through Netlify's **Git Gateway** (`backend: git-gateway` in `admin/config.yml`). Editors don't need GitHub accounts.

Both are switched on in the Netlify dashboard for this site, under **Identity**. Check two settings there:

- **Registration** must be **Invite only**. If it's Open, anyone can sign up and publish to the site.
- **Git Gateway** (Identity → Services) must stay enabled, or editors can sign in but not save.

Everyone who can sign in can edit and publish everything in the CMS; there are no per-section permissions.

### Adding an editor

1. In Netlify, open the site, go to **Identity**, and click **Invite users**.
2. Enter their email address and send the invite.
3. They click **Accept the invite** in Netlify's email. It opens the home page, where they choose a password and are taken into the CMS. (`index.html` loads Netlify's sign-in widget for exactly this; don't remove it.)
4. From then on they sign in at `/admin/`.

If the email doesn't arrive, have them check spam, or delete the user and invite them again.

### Removing an editor

In Netlify, go to **Identity**, open the user, and delete them. They can no longer sign in or publish.

### If the CMS stops working

Netlify has deprecated Git Gateway: it still works, but only gets security fixes. If saving starts failing, the planned replacement is [DecapBridge](https://decapbridge.com/), which also lets editors sign in without GitHub accounts and only needs a change to `backend` in `admin/config.yml`.

## Brand assets

The Brand Assets page (`branding.html`) is fully data-driven, the same way the blog feed is. Nothing on that page is hardcoded — contributors manage it from `/admin/` and the page updates itself.

### Where the content lives

| What | File | CMS entry |
| --- | --- | --- |
| Logos, colors, fonts, usage rules | `content/brand.json` | Brand Assets → Brand Guide |
| Member-contributed photos | `content/photos.json` | Brand Assets → Member Photo Library |

Rendering is handled by `js/brand.js`. Uploaded logo files land in `images/brand-guide/`, member photos in `images/photos/`.

### Adding a logo

1. Go to `/admin/` → **Brand Assets** → **Brand Guide** → **Logos** → *Add*.
2. Fill in the name and description, upload a preview image, and set **Preview background** to `dark` for reversed/white logos so they display against a dark tile.
3. Under **Download files**, add one row per format (SVG, PNG, EPS). The first button renders as the primary button, the rest as secondary.

The existing logo set is in `images/brand-guide/seh-logos/` — five variants (full color, inverse, circle mark, one-color black, one-color white), each as SVG plus small/medium/large PNG, with EPS for the two one-color versions.

### Adding a member photo

1. Go to `/admin/` → **Brand Assets** → **Member Photo Library** → **Photos** → *Add*.
2. Upload the photo, then fill in **Photo credit** exactly as the contributor wants to be named.
3. **Caption** doubles as the image alt text, so write it as a description of what is in the photo.
4. **Tags** drive the filter buttons above the gallery. Reuse existing tags where possible so the filter list stays short.
5. **Usage permission** records what the contributor approved. Fill this in before publishing a contributed photo.

Please resize photos to roughly 1600px wide before uploading — the CMS commits them straight into the repo, so oversized files bloat the site.

### How photos are contributed

There is no public upload form; this is a static site with no backend to receive one. Members email photos to the address on the page, and someone with CMS access adds them. That also keeps the "select" curation step and the usage-permission record in the hands of a coordinator.

## Theming the site

The site ships **four complete looks**, switchable from the small "Theme preview"
dropdown at the bottom of the footer. The choice is remembered per browser and follows
the visitor across every page — blog posts, hub pages, calendar, Hub Finder.

To show options to a group, send links instead of asking them to hunt for the
picker:

| Link | What they see |
| --- | --- |
| `?theme=beacon` | Beacon — high visibility |
| `?theme=sound&mode=dark` | Sound — teal, dark mode |
| `?theme=rainier` | Rainier — evergreen, serif |
| `?theme=` | Back to the default |

e.g. `https://<site>/index.html?theme=sound`. The theme sticks as they browse.

Each look has its own dark mode, so the toggle keeps working in all four.

Adding a look takes three steps and no page edits: copy the two blocks from
`css/themes/_template.css` into `css/themes.css`, add one line to the `SKINS`
list in `js/theme.js`, and run `npm run check`.

To hide the picker when the demo is over, set `SHOW_PICKER = false` at the top of
`js/theme.js`.

Every colour, shadow, font and radius lives in one **theme layer** at the top of
`css/style.css`; the rest of the stylesheet only reads those tokens via `var()`.
That is what makes the look swappable. Two checks keep it that way — run both
before committing, as neither is part of the Netlify build:

```bash
npm run check           # runs all three of the below
npm run check:theme     # fails if a raw colour creeps in below the theme layer
npm run check:contrast  # fails if any theme is unreadable, light or dark
npm run test:theme      # fails if theme switching itself breaks
```

See **[docs/THEMING.md](docs/THEMING.md)** for the full guide, including the
selector pattern for a new skin, how the dark/light axis interacts, and what the
theme deliberately cannot reach (the Google My Maps embed, and the calendar's
single `bgcolor`).

## Calendar embed troubleshooting

If the calendar iframe loads but shows no events:

1. In Google Calendar settings for that calendar, make sure it is shared so events are visible to the public (or at least to the intended audience for embeds).
2. Confirm the calendar ID in `calendar.html` is URL-encoded (`@` must be `%40`).
3. Check that the events are in the future if you are looking at the "Upcoming Events" agenda embed.

## Hub Finder API key on Netlify

The Hub Finder page (`hub-finder.html`) reads the Google Maps key from `window.GOOGLE_MAPS_API_KEY`.

For Netlify deploys, this is generated automatically from the environment variable `GOOGLE_MAPS_API_KEY`:

1. In Netlify site settings, add environment variable `GOOGLE_MAPS_API_KEY`.
2. Keep `netlify.toml` in the repo so Netlify writes `js/runtime-config.js` at build time.
3. The generated `js/runtime-config.js` sets `window.GOOGLE_MAPS_API_KEY` before `js/hub-finder.js` loads.
4. The build also accepts legacy `GOOGLE_API_KEY`, but `GOOGLE_MAPS_API_KEY` is preferred.

For local/manual testing, you can also set the `seh-google-maps-api-key` meta tag directly in `hub-finder.html`.

## Hub pages in the CMS

Hub pages can be edited in the CMS under **Hub Pages**. Each page has a few basics (name, area served, info boxes) and then a stack of sections that editors add, reorder and style: Text, Image & text, Card grid, Call to action and Photo gallery, each with an optional tinted background. The preview beside the form is the real page, rendered with the site's styles.

How it fits together:

- `content/hub-pages/<slug>.md` holds a hub's content. The CMS edits these.
- `npm run build:hubs` (`tools/build-hub-pages.mjs`) turns each into `hubs/<slug>.html`. Netlify runs it on every deploy, and it stops the deploy if a page has a problem, such as an image without a description.
- `js/hub-page-render.mjs` draws the page. The build and the CMS preview (`admin/preview.mjs`) both use it, so the preview always matches the published page.
- The same build writes `content/hub-index.json`, which `js/hubs.js` reads for the **Hubs menu** (every page in `hubs/`, CMS-built or hand-written, shown by neighborhood name) and the **All Hubs directory** (every hub on the NeighborLink Map, `data/hubs.kml`, by sector: green tiles with captain and contact for active hubs, red tiles asking for a captain for the rest). A directory tile links to a hub page here when the map entry's website points at it: either the old `seattleemergencyhubs.org/<slug>/` address, or the "Old website" a CMS page lists (Madison Park lists seattleemergencyhubs.org/madisonpark/, Ravenna lists ravennahub.org).
- **Old-site redirects:** when a CMS page's "Old website" is one of the previous site's hub subsites (`seattleemergencyhubs.org/<folder>/`), the build writes `_redirects` so that address, and every old post and page under it, permanently redirects to the hub page. The hand-written pages' redirects (Ballard, Capitol Hill, West Seattle) and the old map address are in `netlify.toml`.
- Generated files aren't committed (see `.gitignore`, which ignores every `hubs/*.html` except the All Hubs page and the hand-written hub pages). Run `npm run build:hubs` after cloning to see them locally.
- Images for hub pages are in `images/hubs/<slug>/`; documents a hub links to are in `content/hub-files/<slug>/`.
- Hub details (captains, contacts, status) live in the NeighborLink Map for now; refresh the site's copy with `npm run update:hubs`.

Most hubs are in the CMS. Ballard, Beacon Hill, Capitol Hill, Rainier Valley and West Seattle are still hand-written HTML in `hubs/`. To move one of them:

1. Create `content/hub-pages/<slug>.md` with its content, using `fremont.md` as the pattern (or create it in the CMS).
2. Delete its `!hubs/<slug>.html` line in `.gitignore` and run `git rm --cached hubs/<slug>.html`. If it had an old-site address, move its redirect from `netlify.toml` to the page's "Old website" field.
3. Run `npm run build:hubs` and compare the page with the old one.

To add a new kind of section, add it in three places: the `types` list in `admin/config.yml`, a renderer in `js/hub-page-render.mjs`, and its styles under "Hub page sections" in `css/style.css`.

Decap and marked are loaded from unpkg at exact versions with integrity hashes (`admin/index.html`); the comment there explains how to upgrade them.

## Updating the Hub Finder's hub list

The Hub Finder reads `data/hubs.kml`, a copy of the [Seattle NeighborLink Map](https://www.google.com/maps/d/u/0/viewer?mid=1mtS4LK_-BMm2TqP2su-Y1cIZUOk). After the map is edited, refresh the copy:

```sh
npm run update:hubs
```

The script downloads the map, lists every place that was added, removed or changed, layer by layer, and asks before saving. It keeps every layer of the map as Google exports it, except photos, which the site doesn't use. If the map hasn't changed, it says so and leaves the file alone. It refuses to save a download that isn't a map or has no "Sector Hubs" layers, and it warns before saving if a layer disappears or the map shrinks by more than 10%.

It doesn't commit. Look over `git diff data/hubs.kml`, try the Hub Finder, then commit.

- `npm run update:hubs -- --dry-run` shows the changes without saving.
- `npm run update:hubs -- --file export.kml` compares a KML you exported by hand instead of downloading.

## Contact form

`contact.html` posts to a Netlify Function (`netlify/functions/contact.mjs`, served at `/api/contact`) that checks a Cloudflare Turnstile spam challenge and then emails the message through [Resend](https://resend.com). Replies go straight to the sender: the email's Reply-To is the address they entered.

One-time setup:

1. **Turnstile:** in the Cloudflare dashboard, open Turnstile and add a widget for the site's domain(s), including the Netlify preview domain if you want the form to work there. Use the "Managed" mode. Copy the site key and secret key.
2. **Resend:** create an account, verify the domain the email will be sent *from* (it gives you DNS records to add), and create an API key with sending access.
3. **Netlify environment variables:**

| Variable | Value |
| --- | --- |
| `TURNSTILE_SITE_KEY` | Turnstile site key (public; written into `js/runtime-config.js` at build) |
| `TURNSTILE_SECRET_KEY` | Turnstile secret key |
| `RESEND_API_KEY` | Resend API key |
| `CONTACT_TO_EMAIL` | Inbox that receives messages; comma-separate several |
| `CONTACT_FROM_EMAIL` | Sender on the verified domain, e.g. `SEH Website <contact@seattleemergencyhubs.org>` |

4. Redeploy. Until the site key is set, the page shows a "not configured yet" notice instead of the form's Send button working.

To test locally, run `netlify dev` (Netlify CLI) so `/api/contact` exists. Cloudflare publishes [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) that always pass, e.g. site key `1x00000000000000000000AA` with secret `1x0000000000000000000000000000000AA`.

## Dependency security scanning

The packages in `package.json` are pinned to exact versions in `package-lock.json`. Two GitHub features check those pinned versions for known security vulnerabilities. Neither one is part of the Netlify build, so a scan finding a problem never blocks a deploy or a blog post from going live.

### Dependabot (`.github/dependabot.yml`)

GitHub compares `package-lock.json` against its database of security advisories all the time, not only when someone commits. New advisories are often published against versions you've already pinned, so a lock file nobody has touched can still become vulnerable.

- **Security alerts** show up under the repo's **Security → Dependabot** tab, and GitHub emails people who watch the repo.
- **Security update PRs:** when a fixed version exists, Dependabot opens a pull request that updates just that package.
- **Routine update PRs:** once a week, Dependabot opens one grouped PR that brings all npm packages up to date. Once a month it does the same for the GitHub Actions used by the workflow below.

Dependabot's PRs run the security audit below like any other PR. Review the changes, merge if the checks pass, and the next Netlify deploy uses the new versions.

### Security audit workflow (`.github/workflows/audit.yml`)

This runs on every push to `main`, on every pull request, every Monday morning, and on demand from the repo's **Actions** tab ("Run workflow"). It:

1. runs `npm audit --audit-level=high`, which fails if any pinned package has a high or critical advisory, and
2. installs exactly what the lock file pins and runs `npm audit signatures`, which confirms every package was signed by the npm registry and catches a tampered download.

A failed run shows as a red ✗ on the commit or PR. GitHub emails whoever last edited the workflow's schedule, so make sure that's someone who will see it.

### One-time setup

`dependabot.yml` alone only turns on the weekly routine-update PRs. In the repo's **Settings → Code security**, turn on:

- **Dependabot alerts**
- **Dependabot security updates**

Optionally, under **Settings → Branches**, add a rule for `main` that requires the **Security audit** check to pass before a PR can merge.

### Checking locally

```bash
npm audit                # list known vulnerabilities in the pinned versions
npm audit fix            # update affected packages to fixed versions, where possible
npm audit signatures     # verify registry signatures (needs npm 10 or newer)
```

`npm audit fix` changes `package-lock.json`. Run `npm run check` afterwards and commit the lock file. npm 9 and older wrongly report `EEXPIREDSIGNATUREKEY` for packages signed with npm's previous registry key. Update with `npm install -g npm@10` if you see that.
