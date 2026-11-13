# Endpoints

## The short version

An **endpoint is an address you send a request to**, like a counter in a post office. Each counter does one job: one hands out sign-in tokens, one lists articles, one saves an article. The dashboard knows a few dozen of these counters on the WordPress site, and every list, number and save goes through one of them.

There are **two roads** into WordPress:

| Road | Used for | Speed | Who checks permissions |
|---|---|---|---|
| **AMS Fast Read API** (`fast.php`) | Reading: lists, search, dashboard numbers, editor loads | About 0.3 seconds | `fast.php` itself, from the person's roles in the database |
| **WordPress REST** (`/wp-json/...`) | Every write, plus reads the fast road cannot do | About 4 seconds per call, whatever it does | WordPress, natively |

Every fast read has a WordPress REST twin. If the fast road fails, the dashboard quietly takes the slow road, so an outage makes the dashboard slow, never broken.

> **WordPress checks every write with your own account.** When you sign in, our plugin gives you a sign-in token. The dashboard keeps it in an httpOnly cookie (`ams_session`), which the browser's JavaScript cannot read, and sends it in an `X-AMS-Token` header on every call. WordPress then runs the request as you and refuses what your role may not do. The buttons the dashboard hides are only a convenience.

## How a call is made

1. **Sign in.** The sign-in page posts your username and password to our plugin's `web/login`. It answers with a token that lasts 12 hours. Changing your password cancels every token you hold.
2. **The browser never holds the token.** Screens ask our own Next.js routes (`/api/admin/...`) or call server actions. Those run on the server, read the cookie and add the `X-AMS-Token` header.
3. **WordPress or `fast.php` answers as you.** A 401 means the token is gone or expired, and the dashboard sends you back to the sign-in page.
4. **Signing out** deletes the cookie. Nothing is cancelled on the WordPress side; the token simply expires.

The dashboard gives up on a call after a fixed time:

| Call | Gives up after |
|---|---|
| Fast reads | 10 seconds (dashboard Programs chart and the day breakdown: 30 seconds) |
| WordPress REST reads and writes | 30 seconds |
| Program and episode saves, creates and trashes | 5 minutes (publish-time hooks are slow) |
| Cache purge after a save | 2 minutes |
| Uploads | 2 minutes for an image, 10 minutes for video or audio |

Most writes are **server actions**: functions the screen calls on the server, with no fixed address of their own. The tables below list the WordPress address each one ends up calling.

## AMS Frontend API

**Ours.** The plugin `ams-frontend-api.php` (source in `docs/wordpress/`, version 1.32.0 in this repo). It is installed and active. Every path below starts with `https://infotainment.ams.com.kh/wp-json`.

> **Same street, two owners.** Our plugin and AMS3E-API (not ours) both put their routes under `/wp/v2/web/`. The path alone does not tell you who owns a route. The lists on this page do.

### Sign-in

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| POST | `/wp/v2/web/login` | Checks a username and password, returns a 12-hour token plus name, roles and capabilities. 401 wrong password, 403 no dashboard access, 429 after 5 failures from one address (15-minute lockout), 400 over plain http. | Sign-in page | Public. A token is issued only to accounts with one of `edit_posts`, `upload_files`, `manage_options`, `list_users`, `edit_movies`, `edit_tv_shows`, `edit_videos`, `edit_episodes` |
| GET | `/wp/v2/web/me` | Says who a token belongs to. | Session check, only for old sessions without the user cookie | Signed in |

### Articles and cache

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| POST | `/wp/v2/web/post-placeholder` | Creates WordPress's empty placeholder (`auto-draft`) when New article opens, so every save after it updates a known id. WP-Cron deletes untouched placeholders after 7 days. | Article editor (new) | `edit_posts`. You become the author |
| GET | `/wp/v2/web/post-templates` | Lists the post templates the active theme offers. The dashboard keeps the list 10 minutes. | Article editor, Template control | `edit_posts` |
| POST | `/wp/v2/web/cache/purge` | Clears the WordPress site's own saved pages (AMS Cache) for one post: its page, the homepage, its category and tag archives, the landing pages. Body `{ post_id }`. | Article editor, Articles, program screens, after the save returns | `edit_posts` |
| POST | `/wp/v2/web/cache/flush` | Empties all of AMS Cache, like the admin bar's Clear Cache. | Programs › Menus, once after each change | `edit_theme_options` |

### Programs and episodes

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/web/tv-show-episodes?tv_show=<id>` | Published episodes of a show, in pages (`page_no`, `page_size`), with run time and release date. | Program page, Episodes (slow-road twin of fast `episodes`) | Public |
| GET | `/wp/v2/web/tv-show-seasons?tv_show=<id>` | A show's real seasons (wp-admin's Seasons & Episodes box) and which season each published episode sits in. | Program page, season tabs and the episode dialog's season picker | Public |
| POST | `/wp/v2/web/tv-show-seasons/delete` | Removes one EMPTY season. Body `{ tv_show, index, name }`. 409 if an episode is still in it or the season changed since the page loaded. | Program page, Episodes | Whoever may edit that show |
| GET | `/wp/v2/web/episodes-index?filter=all\|none&q=&page=` | Every episode with its program, season and author (1.32.0), a "No program" filter (an episode no live program lists), counts, and the programs episodes may be moved to. `ids=1` returns only the matching ids. (1.31.0) | Programs › All episodes | Whoever may edit episodes |
| POST | `/wp/v2/web/episodes/move` | Files episodes into a program's season, the same way an episode save does; addresses never change. Body `{ ids, tv_show, season: { index, name } }`. Works ~15 s per call and returns `left` for the rest. (1.31.0) | Programs › All episodes | Whoever may edit that show |
| POST | `/wp/v2/web/episodes/trash` | Moves episodes to the trash. Body `{ ids }`; returns `left` like move. (1.31.0) | Programs › All episodes | Whoever may delete episodes |
| GET | `/wp/v2/web/program?id=<id>` | One published program with its artwork and fields. | Program page header (backdrop picture) | Public |

### Profile, settings, roles

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/web/my-stats` | Your own numbers: published, drafts, this month, all-time views, join date. No id parameter, so it can only ever show your own. Kept 5 minutes per person. | Profile | Signed in |
| GET | `/wp/v2/web/featured-program` | The homepage video banner: which program and which artwork. | Settings (slow-road twin of fast `featured`) | Public |
| POST | `/wp/v2/web/featured-program` | Sets the banner. Body `{ movie_id, bg_image }`; 0 hides it or uses the program's own backdrop. | Settings | `manage_options` |
| GET | `/wp/v2/web/roles` | Every role with its capabilities and user count. | No screen calls it today | `list_users` |

### Additions to WordPress's own routes

- The plugin adds fields to **core** routes, so core REST can read and write things it normally hides: `ams_avatar` on users (profile picture), the program and episode meta the editors write, the menu icon meta (`_thumbnail_id`, `_menu_item_image_size`) on menu items, and `ams_season` on episode writes (the season picked in the episode dialog).
- On every publish or unpublish of an article, episode or program, it calls our `/api/revalidate` (see the last section).

## AMS Fast Read API

**Ours.** The file `fast.php` in the plugin folder `ams-fast-api` (source in `docs/wordpress/ams-fast-api/`, version 1.12.1 in this repo). It boots only WordPress's database layer and reads the tables directly, which is why it is about 13 to 48 times faster.

It is called **by file address**, not through `/wp-json`:

`https://infotainment.ams.com.kh/wp-content/plugins/ams-fast-api/fast.php?r=<resource>`

`r=` picks what to read. Every admin resource needs the same `X-AMS-Token` header.

> **The plugin stays deactivated on purpose.** Installed puts the file on disk, and that is all `fast.php` needs. Activating it would add it to the 60-odd plugins every WordPress request boots, the very cost it exists to skip. Keep it installed, keep it deactivated.

It is **read-only**. The one exception is its own daily-views table (`ams_daily_views`), which it fills after a reply has gone out.

### Admin resources

| `r=` | Other parameters | What it reads | Screen | Who may |
|---|---|---|---|---|
| `posts` | `page`, `per_page`, `status`, `q`, `category`, `author`, `after`, `before`, `orderby` | The article list. `q` searches titles and bodies (the only working article search). | Articles | Signed in. Rows are limited to what WordPress would let you see |
| `dashboard` | `days` or `from` + `to` | Every Dashboard number: counts, chart, queue, top lists, today, this week. | Dashboard | Signed in. Editors and admins see the newsroom, others their own. Comment queue needs `moderate_comments` |
| `dash-programs` | `days` or `from` + `to` | Program views per day and Most watched. | Dashboard, Programs section | Signed in |
| `dash-day` | `d`, `kind` (`articles` or `programs`) | One chart day broken down. | Dashboard, clicking a day | Signed in, same scoping as `dashboard` |
| `categories` | none | The whole category tree. | Categories; Article editor; Articles filter; Settings (default category) | Signed in |
| `tags` | `page`, `per_page`, `q` | Tags, most-used first. | Tags (most-used sort only) | Signed in |
| `authors` | none | People with at least one published post. | Articles author filter; Article editor | Signed in |
| `media` | `page`, `per_page`, `q`, `media_type` | The media library. | Media; image pickers | `edit_posts` |
| `programs` | none | Program (`movie`) posts. | Programs | `edit_movies` |
| `program` | `id` | One program for editing. | Program page | That program's edit rights |
| `episode` | `id` | One episode for editing. | Episode dialog | That episode's edit rights |
| `episodes` | `show` | Every episode of a show in one request. | Program page, Episodes | Signed in |
| `settings` | none | Site title, tagline, timezone, date format, default category, posts per page. | Settings | `manage_options` |
| `profile` | none | Your own account. No id, so never anyone else's. | Profile; avatar chip; Article editor | Signed in |
| `featured` | none | The homepage banner setting. | Settings | Signed in |
| `users` | none | User list. | No screen calls it today | `list_users` |
| `roles` | none | Roles. | No screen calls it today | `list_users` |
| `whoami` | none | Who the token is and its capabilities. The cheapest proof that sign-in works. | Manual checks | Signed in |
| `diag` | `k=<key>` | Server facts for debugging. No user data. | Manual checks | Anyone with the key |

> **Where the diag key lives.** It is the constant `AMS_FAST_DIAG_TOKEN`, set in `fast.php` and overridable in `wp-config.php`. Never paste its value into docs, chats or tickets. Adding `k=<key>` to any resource also makes a crash report its file and line.

### Public resources

Resources whose name starts with `pub-` need **no token** and serve published content only, the same as WordPress already shows anyone. The dashboard does not use them. The `pub-` prefix is the security line: **never give a resource that carries private data a `pub-` name.**

## WordPress core REST

**WordPress's own routes**, as the dashboard uses them. Every path starts with `https://infotainment.ams.com.kh/wp-json`. "Fallback" means the slow-road twin of a fast read: it runs only when `fast.php` fails. Permissions here are WordPress's own; the "Who may" column names the main capability.

### Articles

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/posts` | Article list and counts (`per_page=1`, total from the `X-WP-Total` header). | Articles fallback (and the only road for a custom date range, see Traps); Dashboard fallback; SEO list | Signed in. Drafts need `edit_posts` |
| GET | `/wp/v2/posts/{id}` | One article with `context=edit`: body, Yoast fields, template, sticky, password. Also the status check and the real address (`link`). | Article editor; SEO editor; Articles View and Copy URL (`/api/admin/posts/{id}/link`) | Edit rights on that article |
| POST | `/wp/v2/posts/{id}` | Saves, autosaves, publishes, schedules, unpublishes. The SEO screen sends only the three Yoast fields. | Article editor; SEO | Edit rights on that article; publishing needs `publish_posts` |
| DELETE | `/wp/v2/posts/{id}` | Moves to the trash (no `force`, so it can be restored in wp-admin). | Articles; Article editor | Delete rights on that article |

### Categories and tags

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/categories` | Tree fallback, and a name search before a rename or move to refuse duplicates. | Categories | Public read |
| POST | `/wp/v2/categories` | Creates a category. | Categories | `manage_categories` |
| GET | `/wp/v2/categories/{id}` | Reads the current parent or name before a change. | Categories | Public read |
| POST | `/wp/v2/categories/{id}` | Renames or moves. | Categories | `manage_categories` |
| DELETE | `/wp/v2/categories/{id}?force=true` | Deletes. Its children move up to its parent. | Categories | `manage_categories` |
| GET | `/wp/v2/tags` | List fallback, A to Z and least-used sorts, the editor's tag suggestions, the duplicate check before a rename. | Tags; Article editor | Public read |
| POST | `/wp/v2/tags` | Creates a tag. | Tags | `manage_categories` |
| POST | `/wp/v2/tags/{id}` | Renames. | Tags | `manage_categories` |
| DELETE | `/wp/v2/tags/{id}?force=true` | Deletes. | Tags | `manage_categories` |

### Media

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/media` | Library fallback. | Media; image pickers | `edit_posts` |
| POST | `/wp/v2/media` | Uploads one file (raw body, filename in `Content-Disposition`). Images are turned into WebP within 2560 px first. | Every upload, via `/api/admin/upload` | `upload_files` |
| GET | `/wp/v2/media/{id}` | One picture's address. | Program page header, when the backdrop is not public yet | Signed in |
| POST | `/wp/v2/media/{id}` | Saves alt text. | Media | Edit rights on that file |
| DELETE | `/wp/v2/media/{id}?force=true` | Deletes for good. Files have no trash over REST. | Media | Delete rights on that file |

### Movies, shows, episodes

A program is a `movie` post. Its episodes hang off a companion `tv_show` post.

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/movie` | Programs list fallback. Also each published program's real address (`link`) for the View buttons, read anonymously and cached an hour. | Programs | Public for published; drafts need `edit_movies` |
| POST | `/wp/v2/movie` | Creates a program. | New program | `edit_movies` |
| GET | `/wp/v2/movie/{id}` or `/wp/v2/tv_show/{id}` | One program with `context=edit` (fallback), and the "did it really go to the trash?" check. | Program page | That program's edit rights |
| POST | `/wp/v2/movie/{id}` or `/wp/v2/tv_show/{id}` | Saves details, flips Publish or Unpublish, links the movie to its show. | Program page | That program's edit rights |
| POST | `/wp/v2/tv_show` | Creates the episode container as a draft, when Episodes is first used. | Program page, Episodes | `edit_tv_shows` |
| GET | `/wp/v2/episode/{id}` | One episode with `context=edit` (fallback), and the trash check. | Episode dialog | That episode's edit rights |
| POST | `/wp/v2/episode` | Creates an episode, always published. | Episode dialog | `edit_episodes` and `publish_episodes` (not confirmed) |
| POST | `/wp/v2/episode/{id}` | Saves an episode. | Episode dialog | That episode's edit rights |
| DELETE | `/wp/v2/movie/{id}`, `/wp/v2/tv_show/{id}` or `/wp/v2/episode/{id}` | Moves to the trash. | Program page | Delete rights on that post |

Program capabilities come from MasVideos. Our plugin fills the gaps at run time: administrators pass every program check, and other roles get the "others" and "published" variants of the program powers they already hold.

### Menus, settings, profile

| Method | Path | What it does | Screen | Who may |
|---|---|---|---|---|
| GET | `/wp/v2/menus` | Every menu. | Programs › Menus | `edit_theme_options`, even to read |
| GET | `/wp/v2/menu-items` | One menu's items, published and draft. | Programs › Menus | `edit_theme_options`, even to read |
| POST | `/wp/v2/menu-items` | Adds an item at an explicit position. | Programs › Menus | `edit_theme_options` |
| POST | `/wp/v2/menu-items/{id}` | Renames, relinks, changes the icon, or reorders (one call per moved item). | Programs › Menus | `edit_theme_options` |
| DELETE | `/wp/v2/menu-items/{id}?force=true` | Removes an item for good. | Programs › Menus | `edit_theme_options` |
| GET | `/wp/v2/settings` | Site settings fallback. | Settings | `manage_options` |
| POST | `/wp/v2/settings` | Saves site settings. | Settings | `manage_options` |
| GET | `/wp/v2/users/me` | Your account with `context=edit` (fallback). | Profile | Signed in |
| POST | `/wp/v2/users/me` | Saves your name, email, bio, website, password or profile picture (`ams_avatar`). | Profile | Signed in, your own account only |
| GET | `/wp/v2/users` | Author filter fallback. | Articles; Article editor | `list_users` (see Traps) |

## Other people's plugins

**Not ours.** We do not change their code.

### Used by the dashboard

| Method | Path | Owner | What it does | Screen | Who may |
|---|---|---|---|---|---|
| GET | `/wordpress-popular-posts/v1/popular-posts` | WordPress Popular Posts | Top 5 posts over 30 days or 24 hours. | Dashboard fallback only (Top stories, Trending now) | Set by that plugin (not confirmed) |

### Not used by the dashboard

**AMS3E-API**, by Sak Ravuth, serves older routes under `/wp-json/wp/v2/web/` (`get-articles`, `get-article-by-slug`, `get-author` and others). The dashboard calls none of them. Its search route, `find-articles`, is dead: it answers 403.

## Our Next.js routes

**Ours, inside this app.** The browser calls these; they add the token and call WordPress. Each one first checks that a session cookie exists, then the WordPress call checks the token itself.

| Method | Path | What it does | Calls | Screen | Who may |
|---|---|---|---|---|---|
| GET | `/api/admin/dashboard` | Dashboard data. `range` (7, 30, 90) or `from` + `to`. | fast `dashboard` | Dashboard | Signed in |
| GET | `/api/admin/dashboard/programs` | Program views. Same window parameters. | fast `dash-programs` | Dashboard | Signed in |
| GET | `/api/admin/dashboard/day` | One day's breakdown. `d`, `kind`. | fast `dash-day` | Dashboard | Signed in |
| GET | `/api/admin/posts` | Article list. `page`, `q`, `status`, `category`, `author`, `date`. 20 per page. | fast `posts` | Articles | Signed in |
| GET | `/api/admin/posts/{id}/link` | One article's real address. | core `posts/{id}` | Articles, View and Copy URL | Signed in |
| GET | `/api/admin/categories` | Category tree. | fast `categories` | Categories; Articles | Signed in |
| GET | `/api/admin/tags` | Tags. `page`, `q`, `sort`. 40 per page. | fast `tags` or core `tags` | Tags | Signed in |
| GET | `/api/admin/authors` | Author filter. | fast `authors` | Articles | Signed in |
| GET | `/api/admin/media` | Media grid. `page`, `per`, `q`, `type`. | fast `media` | Media; pickers | Signed in |
| POST | `/api/admin/upload` | Uploads one file (form field `file`). | core `POST media` | Every upload | Signed in |
| GET | `/api/admin/programs` | Programs with their public and WordPress addresses. | fast `programs`, core `movie` | Programs; Menus picker | Signed in |
| GET | `/api/admin/menus` | Menus and one menu's items. `menu`. | core `menus`, `menu-items` | Programs › Menus | Signed in |
| POST | `/api/revalidate?secret=<secret>&tag=<tag>` | Refreshes the app's cached pages for the given tags (`tag` can repeat). | none | Called by WordPress on publish | Whoever knows the secret |

> **Where the revalidate secret lives.** On the app side it is the environment variable `REVALIDATE_SECRET` (Dokploy, the app's Environment tab). On the WordPress side it is Settings → Frontend Cache in wp-admin. The two must match. A wrong secret and a missing one look the same from outside: both answer 401.

`/admin/*` pages themselves are guarded by `src/proxy.ts`: no session cookie, straight to `/login`. It checks only that the cookie exists; the real check is WordPress's.

## Traps

All measured on the live site unless marked otherwise. Full detail in `docs/project-context.md` sections 2 to 4.

### Fast road

- **Failures come back as HTTP 200.** `fast.php` answers `ok: false` with the real code in the body, because the host swaps 4xx bodies for its own HTML error page. Only auth stays a real 401. Never judge a fast read by its HTTP status.
- **Version drift is silent.** An older `fast.php` drops parameters it does not know and answers anyway: plausible and wrong. So any read with `before` (custom date range) goes to core REST until `FAST_POSTS_BEFORE_SUPPORTED` in `src/lib/admin/posts.ts` is switched on after an upload is verified, and the Tags A to Z and least-used sorts always go to core REST. Do the same for any new parameter.
- **A missing `fast.php` is slow, not quick.** The web server hands the address to WordPress, which boots everything to draw its 404 page: about 20 seconds per read. After 2 failures in a row the dashboard skips the fast road for 60 seconds (`src/lib/admin/fast.ts`).

### Reads

- **Post search is switched off site-wide.** `wp/v2/posts?search=` and AMS3E-API's `find-articles` both return a plain-text 403, "Native WordPress search is disabled.", which breaks any JSON parse. Tag and category search work. Article search works only through fast `posts` with `q`, so an error in the Articles search is the REST fallback talking. The SEO list sends `search=` to core, so its search box hits this wall (from the code, not re-measured).
- **`/?p=<id>` only resolves articles.** For a program it serves the homepage (Custom Permalinks owns program addresses). A program's address comes from core REST `link`. Even for articles, an anonymous `/?p=<id>` gets the cached homepage; only a browser signed in to wp-admin is forwarded to the real page. That is why the Articles list fetches the real `link` on hover.
- **`tv-show-episodes` orders by post date**, never by episode number. The dashboard sorts by season, then episode, itself.
- **Season labels are not seasons.** "S2:E14" is only a label; Daily Feed's 12 seasons are months. `tv-show-seasons` is the truth.
- **`wp/v2/posts` is not in date order by default.** A plugin puts `menu_order` first. Always send `orderby=date&order=desc`.
- **Core lists an article's categories by name**; `web/*` and `fast.php` list them by id. Sort for yourself.
- **`/wp/v2/users` is refused in about 25 ms** for anyone without `list_users` (site hardening, before PHP runs). Anonymous callers can read it. Fast `authors` is the dashboard's real source.
- **Menus need `edit_theme_options` even to read.** Anonymous gets 401.
- **Category by slug counts its children; by id it does not.** Example: 7,737 against 7,660 for entertainment-news.
- **No view count exists in REST.** `orderby=views` is refused. Views come from WordPress Popular Posts' tables through `fast.php` and `my-stats`.

### Writes

- **Category loops are quietly undone.** Setting a parent to a descendant, or to itself, answers 200 and stores parent 0: the category jumps to the top level.
- **Deleting a parent category keeps its children**; they move up to its parent.
- **Renaming never changes the slug**, so addresses stay put.
- **Duplicate names are refused on create only.** A rename or move into a clashing name answers 200 and leaves two identical-looking terms. The dashboard checks first.
- **A sticky article cannot get a password in one write.** WordPress checks the stored sticky flag, answers 400, and drops every other field in that save. Unstick in its own write first (`updatePost` does this).
- **`sticky` lands a moment after the rest of a write.** Check both status and sticky when you poll.
- **A new menu item goes to the front** (`menu_order` 1) unless you send a position, and positions are never renumbered for you. Send absolute positions 1 to n.
- **A write that takes minutes is a cache hook, not WordPress.** Check the `X-AMS-Cache-Preload` header on the write's response, which `adminFetch` logs for every write. Healthy is `skipped=11`. Fewer means a slow hook is back.
- **A timed-out delete has often worked.** The publish-time hooks keep running after the delete. The dashboard re-reads the post before it reports a failure.
- **An older plugin answers 404 `rest_no_route`** for a newer route (`my-stats`, `tv-show-seasons`, `post-templates`, `cache/flush`). The dashboard hides the feature instead of breaking. Check the live plugin version before trusting a new route.

### Hosting

- **Every core REST call costs about 4 seconds**, whatever it does (OPcache is off, 60-odd plugins load). A screen making N calls pays it N times.
- **The host bans addresses after heavy probing.** Keep test loops slow and small.

## For whoever maintains this

| Setting | Where | What it does |
|---|---|---|
| `API_BASE_URL` | Dokploy environment | The WordPress `/wp-json` base. `fast.php`'s address is derived from it |
| `WP_FAST_URL` | Dokploy environment | Overrides the `fast.php` address |
| `ADMIN_FAST_READS=0` | Dokploy environment | Sends every read down the slow road, for comparing the two |
| `REVALIDATE_SECRET` | Dokploy environment | Must match Settings → Frontend Cache in wp-admin |

The code that calls WordPress: `src/lib/admin/client.ts` (core REST), `src/lib/admin/fast.ts` (fast road), `src/lib/auth/session.ts` (sign-in), `src/lib/admin/upload.ts` (uploads). How the views numbers are built: [How the numbers work](/admin/docs/stats). How the pieces fit: [How it fits together](/admin/docs/overview).
