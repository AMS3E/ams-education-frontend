# Security

## The short version

Think of **each person's WordPress account as their key**. The dashboard holds no keys of its own. It carries your key to WordPress, and **WordPress checks it at every door**: every save, every upload, every list of drafts.

- You sign in once. WordPress gives the dashboard a pass that lasts **12 hours**.
- What you may do is decided by **your own WordPress permissions**, on every request.
- The biggest open risks sit on the **WordPress sites themselves**. They were found in the September 2026 audit, and as of that audit **none had been fixed**.

> **Who can read this page.** Docs opens only for accounts with the WordPress **Administrator role**. It is not enough to hold the `manage_options` permission, because on this site Editors, Authors and Contributors hold that too (see [Audit findings](#audit-findings-september-2026)). Even so, this page names no accounts, files or addresses tied to a weakness.

## How sign-in works

1. You type your username and password on `/login`. The dashboard's server sends them to WordPress **once**, to `POST /wp/v2/web/login` in our AMS Frontend API plugin.
2. WordPress checks them with its normal login check, so any login protection on the site still applies.
3. If they are right, and the account has a reason to be in the dashboard, WordPress hands back a **signed token, valid 12 hours**.
4. The dashboard keeps the token in a cookie named `ams_session`. The cookie is **httpOnly**: scripts in the browser cannot read it. In production it only travels over HTTPS, and it expires with the token.
5. Every call to WordPress carries the token in an `X-AMS-Token` header: saves through the REST API and reads through `fast.php`. WordPress checks the signature and runs the request **as you**, with your own permissions.

> **WordPress is the real gatekeeper.** The dashboard hides buttons you are not allowed to use, but that is only a convenience. If a button showed by mistake, WordPress would still refuse the save.

### What the token is

The token is signed with the site's secret **auth keys** (in `wp-config.php`) plus a small piece of your stored password hash. That gives four consequences:

- Nobody can make a valid token without those secret keys.
- **Changing your password ends all your sessions at once**, on every device.
- **Changing the auth keys ends every session for everyone**, including wp-admin logins.
- There is no list of tokens on the server. **Logging out deletes the cookie in your browser.** A token copied before that keeps working until its 12 hours run out. To stop it sooner, change the password.

### Sign-in protections

| Protection | What it does |
|---|---|
| HTTPS only | WordPress refuses a sign-in over plain `http`. |
| Lockout | After **5 wrong passwords**, sign-in is blocked for **15 minutes**. The message says "Too many attempts". |
| One message for every failure | A wrong username and a wrong password get the same answer, so the page never reveals which usernames exist. |
| Dashboard gate | An account with none of the editing permissions (`edit_posts`, `upload_files`, `manage_options`, `list_users` or the program permissions) gets "no dashboard access" and no token. Pure Subscribers and Visitors stay out. |

> **The lockout is shared.** WordPress counts failures per caller address, and the caller is always the dashboard's server. So five wrong passwords from anyone can lock everyone on that dashboard out for 15 minutes. This follows from the code; not tested live.

### The second cookie

A second httpOnly cookie, `ams_user`, holds your name, roles and permissions **as they were at sign-in**. It saves a 4-second trip to WordPress on every page. It only decides which buttons show; editing it changes nothing WordPress allows. One consequence: after a role change in wp-admin, the buttons update at the person's next sign-in, while WordPress applies the new role at once.

## Roles and permissions

The dashboard does not look at role names. It looks at a short list of WordPress **permissions** (capabilities) that WordPress sends at sign-in.

| Permission | What it opens in the dashboard |
|---|---|
| Any dashboard permission | Sign-in, Dashboard, Articles, Programs, Media, your own Profile |
| `edit_others_posts` | Dashboard numbers for the whole newsroom. Without it you see only your own |
| `manage_options` | Settings (`/admin/settings`, no sidebar item), the Programs → Menus tab, the component library (`/admin/components`). In wp-admin: the Featured Program and Frontend Cache settings pages |
| Administrator **role** | These Docs. Checked by role, not by permission, because too many roles hold `manage_options` |
| `list_users` | User lists in `fast.php`. The dashboard's Users and Roles screens were removed on 2026-11-11; people are managed in wp-admin |
| `upload_files` | Uploading pictures and videos (WordPress checks it on every upload) |
| Program permissions (`edit_movies`, `edit_tv_shows`, `edit_episodes` and others) | Opening and saving programs, seasons and episodes |

Publishing, editing someone else's article and deleting are decided by WordPress on each save. The dashboard sends the request; WordPress answers yes or no.

### The roles on this site

From the AMS Frontend API plugin's notes; not re-checked live. The real state is in wp-admin → Members → Roles.

| Role | In practice |
|---|---|
| Administrator | Everything. Our plugin also lets Administrators pass every program permission |
| Editor | All articles, including other people's |
| Author | Their own articles. On this site Authors **cannot** publish; they can open and save any program |
| Contributor | On this site Contributors **can** publish |
| Subscriber, Visitor | No dashboard access on Infotainment |

All three sites also have a custom "Super Admin" role (found by the audit).

> **Too many people hold admin powers.** The audit found `manage_options` on Editor, Author and Contributor on all three sites, and on Subscriber too on Economy and Education. On Infotainment and Education, Editors can also edit plugin and theme code in wp-admin. About 25 of 83 Infotainment accounts are effectively administrators. Open as of the 2026-09-22 audit.

What this means for the dashboard:

- Everyone holding `manage_options` sees Settings and the Menus tab, and can change the Frontend Cache settings in wp-admin. Docs is the exception: it needs the Administrator role.
- On Economy and Education, a Subscriber account passes the sign-in gate. This follows from the code; not tested.
- The fix is safe for editorial work. The audit checked our plugin: removing `manage_options` from those roles only hides the admin-only screens. Publishing uses other permissions.

## Where secrets live

Names and places only. No value of any secret belongs in these pages, in a repository, or in a chat.

| Secret | What it protects | Where it is kept |
|---|---|---|
| Staff passwords | Each person's account | The WordPress database, stored as hashes. Never in the dashboard or a cookie |
| Auth keys and salts (`AUTH_KEY`, `AUTH_SALT` and six more) | Sign wp-admin logins and every dashboard token. `fast.php` reads the same values | `wp-config.php` on each site (aaPanel → Files) |
| Database password (`DB_PASSWORD`) | WordPress's access to its own database | `wp-config.php` on each site (aaPanel) |
| Dashboard session token | One person's 12-hour session | The `ams_session` cookie in that person's browser. Nowhere on a server |
| `REVALIDATE_SECRET` | WordPress asking the app to refresh its cache after a publish | Dashboard: Dokploy → the app → Environment (production) and the Vercel project's environment variables (staging). WordPress: Settings → Frontend Cache (the `ams_afa_revalidate` option). Both sides must match |
| `AMS_FAST_DIAG_TOKEN` | Opens the diagnostics page of `fast.php` (server facts, no user data) | A default written in `fast.php` itself, so it is also in this repository. A `define` in `wp-config.php` overrides it |
| `AMS_FAST_PUBLIC_KEY` / `WP_FAST_PUBLIC_KEY` | An optional lock on the public reads of `fast.php` | WordPress: `wp-config.php`. Dashboard: Dokploy or Vercel environment. Off by default; whether it is set is not confirmed |
| Application passwords | Let an outside tool use the WordPress API as one user | That user's profile in wp-admin (Users → Profile → Application Passwords) |
| WP Migrate connection key, WP Webhooks inbound key | Remote database copy; incoming webhook actions | Each plugin's settings page in wp-admin, visible to everyone with `manage_options` |
| Telegram bot token, SendPulse API credentials | Contact-form alerts; the email service | Written into the code of two plugins from the previous developer (AMS3E-API and AMS Digital Marketing). The audit says to rotate them |
| Panel logins (wp-admin, aaPanel, Dokploy, Vercel) | Running the sites and the dashboard | Each person's own account |
| Server access (SSH, firewall, nginx) and Cloudflare | The machines and the `ams.com.kh` addresses | MPTC |
| `.env.local`, `.vercel/` | A developer's own settings and Vercel link | The developer's computer. Ignored by git; never commit them |

> **`NEXT_PUBLIC_` settings are public.** They are baked into the code every browser downloads. Never put a secret in one.

The full audit report names accounts and keys. It is kept outside every repository; ask Kimleng.

## What protects what

| What | Protected by | Worth knowing |
|---|---|---|
| Every `/admin` page | 1. The proxy (`src/proxy.ts`) sends you to `/login` if there is no session cookie. 2. The admin layout checks the session is real. 3. WordPress rejects an expired or forged token, and the dashboard sends you back to sign in | Steps 1 and 2 only spare you an empty screen. Step 3 is the real lock |
| Settings, Programs → Menus, component library | `manage_options`, checked on the server before the page is drawn. WordPress checks again on every save | Too many roles hold it (see above) |
| Docs | The Administrator role, checked on the server before the page is drawn | The account menu shows the Docs link only to Administrators |
| Saving articles, programs, media | WordPress, running the request as the signed-in person | |
| Admin reads through `fast.php` | A valid token in the `X-AMS-Token` header, checked against that user's key. Permissions are read fresh from the database and each list is scoped: users and roles need `list_users`, media needs `edit_posts`, settings need `manage_options`, profile is always your own | The token is only accepted in a header, never in the address, so it stays out of server logs. Every admin read is read-only |
| Public reads through `fast.php` (`pub-` resources) | Open on purpose. They serve published content only, the same as WordPress already shows anyone | An optional key can lock them (see the secrets table) |
| `fast.php` diagnostics | Its own key | Shows server facts, never user data |
| `/api/revalidate` | The shared `REVALIDATE_SECRET`. A wrong or missing secret gets a 401 and a log line. If the dashboard has no secret set, every call is refused | A leaked secret lets someone force cache refreshes, which costs server load; it cannot change content. The secret travels in the request address, so it can appear in server logs |
| Dashboard pages in search engines | Marked "noindex" | |

> **Vercel staging writes to the live WordPress.** Same WordPress, same accounts, same content. A test on Vercel publishes, edits and deletes real articles. Only AMS has access to the Vercel project.

### Found outside the audit

On 2026-09-02, WordPress's REST API was measured accepting requests from any website, with browser credentials allowed (recorded in `docs/project-context.md`). The dashboard does not depend on this, because its token travels in a header. The risk to wp-admin sessions has not been assessed.

## Audit findings (September 2026)

A read-only audit of all three WordPress sites, done 2026-09-21 and 22. **No site showed signs of a break-in**: core files match the official copies and the uploads hold no malware. **But many doors are unlocked.** The same developer set up all three sites with the same shortcuts, so most weaknesses appear three times.

Status is "open as of the 2026-09-22 audit" unless a later fix is recorded. The owner and the boss pick from the report's tiered plan. For the parked and broken items outside security, see [Known issues](/admin/docs/known-issues).

### The ten that matter most

The report's own top list, in its order.

| # | Risk | Sites | Status |
|---|---|---|---|
| 1 | **Staff emails on domains AMS does not own.** 55 accounts, about 20 of them admin-capable, use email domains outside AMS's control; one of those domains is registered by nobody. Whoever gets such a domain receives those accounts' password-reset emails. | All three | Open |
| 2 | **Social login trusts the email address.** "Continue with Google / Facebook" is on and matches accounts by email. Combined with #1, an outsider could get into those accounts without even a password reset. | All three | Open |
| 3 | **Admin permission on too many roles.** Editors, Authors, Contributors (and Subscribers on two sites) hold `manage_options`; Editors can edit plugin code on two sites. 73 of 237 accounts are effectively administrators. | All three | Open |
| 4 | **Remote database copy switched on.** A migration plugin accepts remote "pull" and "push" with a single key. Anyone holding it could download or replace the whole database. | Active on Economy and Education; switched off on Infotainment with its settings kept | Open |
| 5 | **Database copies outside the sites.** Full copies were sent off the sites 14 times, to addresses under a domain AMS has lost. Three full database dumps sit in a public folder on Education. The copies include password hashes. | All three | Open |
| 6 | **No backups since early 2024.** Nothing has been backed up through WordPress since then. Whether aaPanel keeps a copy elsewhere is unknown. If the server fails, the sites could be lost. | All three | Open. The aaPanel check is parked |
| 7 | **Secrets written into plugin code.** The same Telegram bot token and SendPulse credentials sit in plugin code on all three sites, readable by anyone who can see the code. They also reached an AI chat log during the audit. A second bot token sits in an Economy plugin. | All three | Open. Not confirmed rotated |
| 8 | **An old plugin copy the server still runs.** A 257 MB copy of an old plugin folder (63 old plugin versions) is still executed by the web server. Old versions are exactly what attackers scan for. | Education | Open |
| 9 | **Search depends on a lost domain.** Site search and the article webhooks call a service under `amscloud.cc`, a domain AMS no longer controls. It expired on 2026-10-09 and project notes now record its addresses as dead. | All three | Open. The effect on public search today is not confirmed |
| 10 | **No OPcache.** About speed: every request reloads about 68 plugins from disk. The likeliest cause of the fixed 4 seconds per request. | All three | Open |

### Also found

| Risk | Sites | Status |
|---|---|---|
| **Contact-form messages are public.** An address in the previous developer's plugin returns every contact-form submission (names, emails, messages) to anyone. A second one lets anyone trigger a test alert. | Infotainment | Open |
| **Outside tools with admin API keys.** Application passwords on high-level accounts belong to an outside automation and AI tool and to an automation server. Nobody has claimed them. | All three | Open |
| **A customer plugin with no permission checks.** Inactive today. If anyone switched it on, customer names, phones and addresses would become public and invoices could be marked paid. Its customer tables are still in the database. | Economy | Open |
| **Stray files the server hands to anyone.** Large public debug logs, a cached email-service login token, and a leftover aaPanel one-click login helper. | Debug logs: Infotainment, Economy. Token file: all three. Login helper: Infotainment | Open |
| **Error messages show server paths, and PHP errors are logged nowhere.** | All three | Open |
| **Usernames are listed publicly** through WordPress's user API, which hands out half of every login. | All three | Open |
| **The `fast.php` diagnostics key** is the same default on all three sites and is written in the plugin file. Low risk (server facts only); rotate when convenient. | All three | Open. The default is still in the current `fast.php` |
| **Updates waiting.** Economy runs WordPress 6.9.8, one major version behind; 3, 8 and 7 plugin updates were waiting. | All three | Open |
| **XML-RPC is enabled**, an old remote-login door most sites switch off. | All three | Open |
| **A URL plugin's settings were open to every Contributor.** AMS Khmer To Slug needed only `manage_options`, one setting away from rewriting article addresses on every save. | Infotainment, Economy | **Deactivated** on 2026-10-26/27 when AMS Permalink replaced it. Still installed as a rollback. Education never had it |

### Checked and clean

- WordPress core files intact on all three.
- No malware in the uploads folders.
- New-user registration closed on all three.
- Mail goes out through AMS's own mail server from a real AMS sender.
- Our own plugins on the sites matched this repository at the time.

### The plan, in short

Nothing in it has been chosen yet. Tiers 0 to 2 are free and need only the panels Kimleng already has.

| Tier | When | What |
|---|---|---|
| 0 | Today, about 30 minutes, no side effects | Rotate the Telegram and SendPulse credentials. Switch off remote database pull and push and reset its key. Delete Education's database dumps and old plugin folder. Revoke the unclaimed application passwords |
| 1 | This week, panels only | Take a database backup through aaPanel first. Real emails on every account. Remove `manage_options` from the non-admin roles. Decide on social login. OPcache on, error display off, error logging on. Delete the stray files and the unused customer plugin |
| 2 | After a backup | Updates. Remove unused plugins. Force a password reset for admin-capable accounts. Delete test accounts |
| 3 | Needs answers or MPTC | Move search off the lost domain. Delete the old database copies on the Dokploy server (needs MPTC's server access). Set up off-server backups. Remove the old marketing plugin |
| 4 | Code, through Vercel then Dokploy | Permission check on the contact-form addresses. Hide the public username list. (The single URL builder is done: AMS Permalink, October 2026) |

## Rules for the team

- **One account per person.** No shared logins, no "office" account.
- **Strong, unique passwords.** Never reuse your Facebook or email password.
- **Smallest role that does the job.** Administrator only for the people who run the site.
- **A real AMS email on every account.** Password resets go there.
- **Remove people who leave on the same day**, with their application passwords. When deleting, give their articles to someone else (WordPress asks).
- **Never share passwords in Telegram, Facebook, email or any chat.** If someone needs access, they get their own account.
- **Never paste a secret** (password, key, token, a line of `wp-config.php`, a cookie) into a ticket, a document, a screenshot or an AI chat.
- **Plugins only from the source in this repository** (`docs/wordpress/`) or the official WordPress directory. No zips from chats. Uploading plugins is Kimleng's job.
- **Delete test accounts** when the test is done.
- **Report anything odd to Kimleng**: an admin you don't know, a post nobody wrote, a sign-in you didn't make, a lockout you didn't cause.

## If something leaks or looks wrong

Work in this order.

1. **Tell Kimleng.** Write down what you saw and when.
2. **A password leaked:** change it in wp-admin (Users → Profile). This also ends that person's dashboard sessions at once, everywhere. Logging out alone does not.
3. **A secret leaked:** replace it where it lives (see [Where secrets live](#where-secrets-live)), on both sides when there are two.
   - `REVALIDATE_SECRET`: a new value in WordPress (Settings → Frontend Cache) and in Dokploy's Environment tab (and Vercel's), then redeploy the dashboard.
   - The `fast.php` diagnostics key: define a new `AMS_FAST_DIAG_TOKEN` in `wp-config.php`.
   - An application password: revoke it in that user's profile.
   - Telegram or SendPulse: revoke and reissue in that service, then update the plugin.
4. **Sign everyone out** when you cannot tell whose account is affected, or the auth keys themselves leaked: replace all eight auth keys and salts in that site's `wp-config.php` (aaPanel → Files). Every dashboard token and every wp-admin login stops at once, and everyone signs in again. `fast.php` follows on its own.
5. **Check the users list** in wp-admin. Look at every role with admin powers for accounts nobody knows, unfamiliar emails and recent creation dates, and check each admin's application passwords. Remove anything nobody claims.
6. **Anything at server level goes to MPTC**: strange files outside WordPress, the servers themselves, SSH, firewall, nginx, the old database copies on the Dokploy server, and Cloudflare. Kimleng has no access there.

How to deploy, upload a plugin or clear caches after a fix: see [How-to](/admin/docs/how-to).
