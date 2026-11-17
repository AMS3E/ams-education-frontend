# Plugins

A **WordPress plugin is an add-on you drop into WordPress, like an app on a phone.** Once it is active, WordPress runs it on every request, and switching it off removes everything it added. The site runs about 60 of them, and every one of them costs time on every request, which is why wp-admin is so slow.

Three kinds matter here:

- **Our permanent plugins.** Written and maintained by AMS - Soth Kimleng. They stay installed. The dashboard depends on the first two.
- **Our one-time helpers and probes.** Small tools installed for a day to fix or measure one thing, then deleted.
- **Other people's plugins.** Written by someone else, but the dashboard depends on what they store or serve.

The source of every plugin we wrote lives in `docs/wordpress/` in this repository. The `.zip` files beside them are build outputs, ignored by git.

## Our permanent plugins

| Plugin | Repo version | Live on infotainment | What breaks without it |
|---|---|---|---|
| AMS Frontend API | 1.33.0 | 1.32.0, active | Sign-in, every save, programs and seasons |
| AMS Fast Read API | 1.12.1 | 1.12.1, installed and **deactivated on purpose** | Lists turn slow, views numbers disappear |
| AMS Permalink | 1.0.0 | 1.0.0, active | New article addresses and old-link forwarding |
| AMS Ads Manager | 3.0.0 | 3.0.0, active | Every Damrei ad and the MSA popup |
| AMS Theme Exporter | 1.0.0 | Not confirmed | Nothing in daily use |

### AMS Frontend API

**The dashboard's main door into WordPress.** It adds the addresses the dashboard needs that WordPress does not have on its own.

What the dashboard uses it for:

- **Sign-in.** `web/login` checks a real WordPress username and password and hands back a signed token valid for 12 hours. Every later request carries that token in an `X-AMS-Token` header, and the plugin makes WordPress run the request as that person, with that person's permissions.
- **Programs and episodes.** It exposes the program fields MasVideos keeps hidden (video source, run time, release date, season), gives roles the program-editing rights MasVideos never granted, keeps a show's season list in step when an episode is saved, and serves `web/tv-show-seasons` and `web/tv-show-seasons/delete`.
- **Program and episode addresses.** A program made in the dashboard gets `/program/<name>`, and its published episodes get `/program/<name>/s1e1`. When another live episode already has that address, the new one gets `s1e1-2`, `-3` and so on (1.33.0), so a number at the end means a duplicate somewhere. An address that exists is never changed.
- **Cache refresh.** `web/cache/purge` clears AMS Cache for an article and every page that lists it after a publish. `web/cache/flush` empties the whole cache after a menu change.
- **Fast saves.** On dashboard saves it skips AMS Cache's page warmer and the theme's per-episode purge. Without that, deleting an article took about 97 seconds and saving an episode about 139 seconds; with it, both take 4 to 5 seconds.
- **Smaller jobs.** A new article's id the moment the editor opens (`web/post-placeholder`, which stops duplicate drafts), the post template list, the roles list, the featured program setting, the profile picture field, and your own numbers on the Profile page (`web/my-stats`).

**If it is switched off:** nobody can sign in to the dashboard and no save goes through. The public WordPress site keeps running. Editors can still work in wp-admin, slowly.

**Source:** `docs/wordpress/ams-frontend-api.php`, a single file. Build the zip with `build-frontend-api-zip.ps1`.

**Other sites:** economy and education run their own builds of the same code (1.32.0 on all three since 2026-11-14), each with its own description and embed origins.

> **Two version numbers.** The `Version:` line in the header and the `AMS_AFA_VERSION` constant further down both say 1.33.0. The header is what wp-admin shows. The constant only feeds a cache key, so bump both when you release.

> **The token secret.** Tokens are signed with a key derived from WordPress's own salts in `wp-config.php`. Changing a user's password cancels all of that user's tokens. Changing the salts cancels everyone's.

### AMS Fast Read API

**The quick reading lane.** A normal WordPress request costs about 4 seconds before it does any work, because every plugin loads. This plugin's file `fast.php` loads only WordPress's database layer and reads the rows directly, so the same answer comes back in about 0.3 seconds.

What the dashboard uses it for: every list screen (articles, categories, tags, users, media, programs, roles), the single-item editor reads, and **all the views numbers** on the dashboard (see [How the numbers work](/admin/docs/stats)). It accepts the same sign-in token as AMS Frontend API and limits every answer to what that person may see. It only reads, with one exception: it fills its own day-totals table, `ams_daily_views`, used for chart periods longer than 90 days.

**It is installed and deactivated on purpose.** The dashboard calls `fast.php` by its file address, and installing the plugin is all that needs. Activating it would add it to the plugins every request pays for, the very cost it exists to avoid. Keep it installed and keep it off.

**If the files are removed:** lists and editor reads fall back to normal WordPress requests and still work, about 4 seconds per call. The views numbers, the program chart and the day breakdown show as unavailable, because only this plugin can read the view tables quickly enough.

**Source:** `docs/wordpress/ams-fast-api/` (`fast.php` does the work, `ams-fast-api.php` is an empty shell so WordPress can list it, `tests.php` runs offline checks with `php docs/wordpress/ams-fast-api/tests.php`). Build with `build-fast-api-zip.ps1`.

**Other sites:** economy and education run older 1.8.x builds (last recorded in September). Exact live versions not confirmed.

> **Silent version drift.** `fast.php` ignores a setting it does not know instead of refusing it, so a dashboard that sends a newer setting to an older upload gets a plausible wrong answer. When a new setting is added, the dashboard keeps using the slow route until the upload is confirmed (see `FAST_POSTS_BEFORE_SUPPORTED` in `src/lib/admin/posts.ts`).

> **Where its keys live.** The diagnostic key is written inside `fast.php` itself. Never paste it into a page, chat or ticket.

### AMS Permalink

**Builds each new article's address from its category, and keeps old links alive.** When an article's address changes, the old one is saved on the article, a visit to it forwards to the new address, and the old cached page is cleared.

It replaced AMS Khmer To Slug, which rewrote the address on every save and threw the old one away, so changing a published article's category used to break every link to it.

Rules it follows:

- **Future articles only.** Articles published before it was switched on are frozen and never touched.
- **One writer per site.** It is the only thing that fills the address field. On economy and education, the old writer inside AMS Frontend API was removed in the same release.
- The category's own address comes from the address typed on the category (the Custom Permalinks field). The boss's `news/<name>/` addresses are typed on 9 categories on infotainment, 6 on economy and 7 on education.
- Each article's edit screen in wp-admin has a read-only "AMS Permalink" box showing its address and any old addresses.

**Live:** 1.0.0, active on all three sites since 26 to 27 October 2026.

**If it is switched off:** new articles get WordPress's plain address without the category, and old addresses of moved articles stop forwarding and show "page not found".

**Source:** `docs/wordpress/ams-permalink/ams-permalink.php`. Not committed to git yet.

> **Links that broke before it went live stay broken.** The old addresses were never saved, so there is nothing to forward from.

> **Never run two writers.** AMS Khmer To Slug is still installed on infotainment and economy, deactivated, as a rollback. Do not activate it while AMS Permalink is on.

### AMS Ads Manager

**Serves every ad script on the WordPress site.** It prints Damrei's (Gamma) zone list, takes turns between Damrei and MSA's popup on each device, and draws MSA's popup frame itself. Settings live in wp-admin under **Settings → AMS Ads**.

The dashboard does not use it. The public WordPress site does.

**Live:** 3.0.0 on all three sites since 1 November 2026.

**If it is switched off:** every Damrei zone and the MSA popup stop on the whole site, because the theme no longer serves Damrei itself.

**Source:** `docs/wordpress/ams-msa-popup/`. Run `build-msa-popup-zips.sh`: it makes three zips, one per site, each pinned to that site's MSA zones. The `ams-msa-popup-<site>/` folders are build output; edit only `ams-msa-popup/`.

> **Keep the folder name.** The plugin's folder is `ams-msa-popup` on purpose. That name is how WordPress recognises it. A zip with a different folder name installs as a second plugin and loses the saved settings.

> **Tick, then save.** Changing a setting without pressing Save Changes does nothing. The status box at the top of the settings page shows what is really in force.

### AMS Theme Exporter

**Downloads any installed theme as a zip, straight from the server.** It is under **Tools → Theme Exporter** in wp-admin. It only reads. The zip is an exact copy of the live theme, so it doubles as a rollback before a theme is replaced.

It was kept installed as a reference tool in August 2026, when there was no other way to get theme files off the server. Kimleng now has aaPanel, which can do the same. Whether it is still installed is not confirmed.

**If it is removed:** nothing breaks. **Source:** `docs/wordpress/ams-theme-exporter/`.

## Helpers and probes

These are our tools for one job. **None of them stays active.** The rule for every one: install, use, delete.

Probes are installed and **never activated**. Each ships a separate file that is opened directly in the browser by its address, so it runs without loading WordPress's plugins and costs the rest of the site nothing. Each probe file is protected by a key written inside that file. Delete the probe when the report is in, because the file stays reachable as long as it is on the server.

| Tool | What it was for | Status |
|---|---|---|
| `ams-cron-probe` | Reads out every moving part of WP-Cron, to find why scheduled posts sat at "Missed schedule". Found that all three sites had WP-Cron switched off in `wp-config.php` (September 2026). | Probe. Reinstall to re-check cron, then delete. Current state not confirmed |
| `ams-show-probe` | Found why some TV shows crashed wp-admin with "critical error" and why some episodes were invisible on program pages (November 2026). | Probe. Deleted from infotainment after use |
| `ams-views-probe` | Timed the sums over the WordPress Popular Posts view table before the long chart periods were built (November 2026). | Probe. Deleted from infotainment after use |
| `ams-write-probe` | Measured what a save costs and which plugin charges for it. Found the slow cache warmer and the theme's episode purge. | Probe. The September audit still found it on infotainment, inactive. Current state not confirmed |
| `ams-fast-probe` | The first test of the quick reading lane, before AMS Fast Read API existed. | Probe. Replaced by AMS Fast Read API |
| `ams-boot-timer.php` | Measured where WordPress's 4 seconds per request go and whether OPcache is on (it is off). | Activate, read, deactivate and delete. Current state not confirmed |
| `ams-audit-export` | Packs a site's settings, plugin code and category tables into one zip for the September 2026 security audit. Source folder is ignored by git. | Delete after the export. Deletion on all sites not confirmed |
| `ams-category-merge` | Adds or removes a category across many posts without re-saving them, with a log and one-click revert (August 2026). | Use, then delete. Current state not confirmed |
| `ams-category-move` | Moved every movie-and-music article into entertainment news before those categories were deleted (October 2026). | Use, then delete. Deletion on infotainment not confirmed |
| `ams-link-fix` | Fixed the landing pages' "view all" links after the category addresses moved. Each site had its own edition (October 2026). | Use, then delete. Deleted on economy and education; infotainment not confirmed |

> **Test helpers on the practice site first.** A local copy of infotainment runs on the Mac (`practice-wordpress/` in the workspace folder). Helpers that change content were all run there before touching a live site.

## Other people's plugins

We did not write these, but the dashboard depends on them. Do not update or remove one without checking what is listed here.

| Plugin | What it does | Why the dashboard cares |
|---|---|---|
| AMS3E-API (by Sak Ravuth) | Older `wp/v2/web/*` addresses for reading articles and authors (`get-articles`, `get-author`, and others) | **Not ours.** Our AMS Frontend API adds its own addresses under the same `wp/v2/web` name, so the two share one address space. Its routes are not maintained by us |
| AMS Cache (by Chetra Chann, an earlier developer) | Keeps a ready copy of each WordPress page for 24 hours | Every publish from the dashboard asks AMS Frontend API to clear the right pages in it. A copy of version 3.1.4 sits in `docs/wordpress/ams-cache.zip` for reference only |
| Custom Permalinks | Stores and serves each article's and program's address | AMS Permalink writes into its field. The dashboard's View links read the address it produces |
| AMS Khmer To Slug (by an earlier developer) | The old address writer | Replaced by AMS Permalink. Deactivated on infotainment and economy, kept as a rollback. Education never had it. Never run it beside AMS Permalink |
| MasVideos (with the Vodi theme) | Programs, TV shows, seasons and episodes | Hides its fields from WordPress's API, which is why AMS Frontend API exists. Its season sort crashes on PHP 8 when a season has no position |
| WordPress Popular Posts | Counts every page view on the WordPress site | Every views number in the dashboard comes from its tables. See [How the numbers work](/admin/docs/stats) |
| Yoast SEO | Search titles, descriptions and share images | The dashboard's SEO panel writes Yoast's title, description and focus keyword. Yoast drops AVIF share images, which is why the dashboard converts every upload to WebP |
| Redirection | Hand-made forwards from old addresses | Not called by the dashboard. Holds the forwards for old category-page addresses on infotainment. Economy has it too, and its `^/pr/news/` rule must stay disabled. Education does not have it |
| KH Images - Image Optimizer | Compresses images uploaded in wp-admin | Works only in wp-admin's browser and skips AVIF, so the dashboard does its own conversion (`src/lib/admin/image-normalize.ts`). A reference copy sits in `docs/wordpress/kh-images-optimizer/`, ignored by git |

## Updating a plugin

1. **Change the source and bump the `Version:` line.** For AMS Frontend API, bump `AMS_AFA_VERSION` too.
2. **Check the PHP compiles:** `php -l <file>`. A syntax error in AMS Frontend API takes down every dashboard save at once.
3. **Build the zip with an inner folder.** The zip must contain `ams-frontend-api/ams-frontend-api.php`, never the file at the top level. Without the inner folder, WordPress names the folder after the uploaded file; if an older upload is still on the server it renames the new one `-1` and installs a second copy instead of replacing the live one (this happened with AMS Frontend API 1.25.0 on 11 November 2026). The build scripts in `docs/wordpress/` already do this. By hand: make a folder with the plugin's exact name, put the files in it, and zip the folder.
4. **Kimleng uploads it.** wp-admin → Plugins → Add New → Upload Plugin → choose the zip → **Replace current with uploaded**. wp-admin's file editor cannot save on this server, so upload is the only way in. If WordPress offers to install instead of replace, stop: the folder name is wrong.
5. **Test on one site first**, normally infotainment. Check the version on the Plugins screen and try the feature. Then do the next site.
6. **Never upload one site's build to another.** The three sites run different versions, and some builds are pinned to one site (the ads zips). AMS Frontend API's source also differs per site.

> **Probes are not updates.** A probe zip is installed and left deactivated, then deleted. Do not activate a probe to "make it work".
