# For a new developer

Welcome. This page gets you from zero to a working copy of the dashboard on your own computer, shows you where things live, and lists the rules this project runs by. Read [How it fits together](/admin/docs/overview) first if you haven't: it explains the pieces this page talks about.

## What you need

| Thing | Why | Who gives it to you |
|---|---|---|
| Node.js 22 and npm | Runs the app. The production image uses Node 22 too | Install it yourself |
| Git and the GitHub repositories | The code | Kimleng |
| A WordPress account with the right role | You sign in to the dashboard with it, locally too | Kimleng, in wp-admin |
| Dokploy panel | Production deploys | Kimleng |
| Vercel team `ams-digital` | Staging deploys | Kimleng |
| aaPanel | Files and settings on the WordPress server | Kimleng, only if your work needs it |

> **Your local copy works on live content.** The dashboard has no test database. Running it on your computer signs you in to the real WordPress, and anything you save, publish or delete is real. Practise on a draft you made yourself.

## The three repositories

Each AMS3E site has its own repository. They sit side by side in one folder:

| Repository | Site | Made from |
|---|---|---|
| `ams-infotainment-frontend` | Infotainment | The original |
| `ams-economy-frontend` | Economy | A copy of Infotainment (August 2026) |
| `ams-education-frontend` | Education | A copy of Economy (August 2026) |

The copies share **no git history** with the original, and they have drifted apart since. So a change is never copied file by file: it is built in Infotainment first, tested, and then **rebuilt** in the other two, checking each one's own code as you go. The two copies were made by a less experienced developer: don't assume anything in them was done on purpose.

## Run it on your computer

```
npm install
npm run dev
```

Then open `http://localhost:3000/admin` and sign in with your WordPress account.

- `npm install` also generates the styling code (Panda CSS writes `src/styled-system/`). If styles look missing, run `npx panda codegen`.
- No settings file is needed for the basics: every setting falls back to Infotainment's live addresses.
- To work against Economy or Education instead, set the addresses in a `.env.local` file (see the table below).

## Settings (environment variables)

Names only. The values live in Dokploy (production), the Vercel project (staging) or your own `.env.local` (never commit it).

| Name | What it sets |
|---|---|
| `API_BASE_URL` | The WordPress REST address the server calls (`https://<site>/wp-json`) |
| `NEXT_PUBLIC_WP_ORIGIN` | The WordPress site's address, for "View on WordPress" links |
| `NEXT_PUBLIC_SITE_URL` | The site's public address, for links and sharing |
| `WP_FAST_URL` | Where `fast.php` lives, if it ever moves |
| `ADMIN_FAST_READS` | `0` sends the dashboard's reads down the slow WordPress road instead of `fast.php`. For comparing the two |
| `PUBLIC_FAST_READS`, `WP_FAST_PUBLIC_KEY`, `PRERENDER_PUBLIC` | Old settings for the app's own public pages. The dashboard does not use them |
| `NEXT_PUBLIC_REVIVE_JS`, `NEXT_PUBLIC_REVIVE_ID`, `NEXT_PUBLIC_ADS_SOURCE` | The ad server tag for the app's own public pages. The dashboard does not use them |
| `REVALIDATE_SECRET` | The shared password WordPress uses to ask the app to refresh its cache |

> **`NEXT_PUBLIC_` settings are baked in when the app is built.** On Dokploy they go under **Build-time Arguments**, not the Environment tab. Put them in the wrong place and the build silently uses the default.

## Where things live

| Folder | What is in it |
|---|---|
| `src/app/admin/` | The dashboard's pages (one folder per address) |
| `src/components/admin/` | The screens, and `ui.tsx`: the shared buttons, fields, dialogs and cards every screen is built from |
| `src/lib/admin/` | The code that reads from and writes to WordPress for the dashboard |
| `src/lib/auth/` | Sign-in and the session |
| `src/lib/i18n/parts/` | Every piece of dashboard text, in English and Khmer |
| `src/content/docs/` | These Docs pages, as plain text files |
| `panda.config.ts` | Colours, shadows and text sizes for the whole admin |
| `docs/` | The developer notes (see below) and the WordPress plugin sources in `docs/wordpress/` |

The developer notes in `docs/` go deeper than these pages:

- `docs/project-context.md`: the backend, the traps, the working agreements. Read it before touching WordPress or deploying.
- `docs/session-log.md`: what was done in each work session, newest first.
- `docs/admin-design-system.md`: the admin's look. Read it before styling a screen.

## Before you write code

- **This is Next.js 16.** Some things differ from older versions you may know (for example, `src/proxy.ts` instead of a middleware file). The matching guide ships with the code in `node_modules/next/dist/docs/`.
- **Every word on screen goes through the phrasebook.** Write `t("some.key")` and add the English and the Khmer in the same part file under `src/lib/i18n/parts/`. The build fails if the Khmer is missing.
- **Use the shared pieces in `ui.tsx`** instead of styling a new button or field from scratch. The component library at `/admin/components` shows them all.
- **Sizes are written in px and grow by themselves.** The admin shows all text 12.5% bigger than written. If you set a font size outside Panda (an inline `style`), use `textPx()` from `tokens.ts` so it grows too.

## Checking a change

There is no automatic test suite. Three checks, run in the project folder, must pass before anything ships:

```
npx tsc --noEmit
npm run lint
npm run build
```

Then try the change yourself in the browser: the screen you touched, in light and dark, in English and Khmer, and at phone width.

## House rules

1. **Staging first.** A change goes to Vercel first. Only after Kimleng has tested it there does it go to GitHub `main` and then Dokploy.
2. **Nothing is pushed to GitHub without Kimleng's word.** Pushing is the step before production.
3. **Infotainment first.** New features are built here. Economy and Education get them after Kimleng confirms.
4. **One Dokploy app at a time.** The server has little memory; two builds at once can fail both.
5. **Ask before you decide.** For anything bigger than a fix, describe the options and let Kimleng pick.
6. **No secrets in the code, the Docs, chats or tickets.** See [Security](/admin/docs/security).
7. **Commit messages carry no AI co-author or "generated with" lines.**

## When something goes wrong locally

| Problem | Fix |
|---|---|
| The computer runs hot and `next dev` gets slow | The dev cache has grown too big. Stop the server, delete `.next/dev`, start again |
| Styles are missing or class names don't apply | Run `npx panda codegen`, then restart `npm run dev` |
| Every screen says you are signed out | Your sign-in lasts 12 hours. Sign in again |
| Lists load slowly (about 4 seconds) | The fast road (`fast.php`) is failing and the app fell back to WordPress. See [Endpoints](/admin/docs/endpoints) |

## Read next

- [Plugins](/admin/docs/plugins): what runs inside WordPress.
- [Endpoints](/admin/docs/endpoints): every address the dashboard calls.
- [How-to](/admin/docs/how-to): deploying and the other jobs you will repeat.
