# How-to

Step-by-step recipes for the jobs that come back. Each one says what it is for, what to do, and how to know it worked. Commands run in a terminal inside the site's project folder unless a step says otherwise.

## Deploy to Vercel (staging)

**What it's for:** putting a new build on the staging address (`ams-infotainment-frontend.vercel.app`) so it can be tested before production. Staging talks to the live WordPress, so what you do there is real.

The Vercel projects are deliberately **not connected to GitHub**: the free plan refuses deploys from commits made by people outside the Vercel team. So builds are sent from a computer, from a copy of the code without its git folder.

1. Check the build passes: `npm run build`.
2. Make a clean copy in a scratch folder. For committed work:
   ```
   mkdir -p <scratch>/deploy
   git archive HEAD | tar -x -C <scratch>/deploy
   ```
   For work that is not committed yet, copy what git sees instead:
   ```
   git ls-files -co --exclude-standard -z | tar --null -T - -cf - | tar -x -C <scratch>/deploy
   ```
3. Copy the Vercel link folder in: `cp -R .vercel <scratch>/deploy/`.
4. Send it, then make it the live staging build:
   ```
   npx -y vercel@59.15.1 deploy --yes --scope ams-digital --cwd <scratch>/deploy
   npx -y vercel@59.15.1 promote <deployment-url> --scope ams-digital
   ```

> **`--scope ams-digital` is required** on every Vercel command; without it the CLI looks for the project in the wrong account. The promote step builds again, so allow a few minutes.

**How you know it worked:** the staging address shows the new build (see [Check which build is live](#check-which-build-is-live)).

## Deploy to Dokploy (production)

**What it's for:** putting a tested build in front of the whole team. Only after the build was tested on Vercel and Kimleng said so.

1. Push the tested commits to GitHub `main`.
2. Open the Dokploy panel, project **Three E**, and the site's app.
3. Press **Deploy**. Automatic deploys are off for the dashboards, so nothing happens until you do. A build takes a few minutes.
4. Deploy **one app at a time**. The server has little memory, and two builds at once can both fail.

> **Settings that start with `NEXT_PUBLIC_`** go under **Build-time Arguments** in Dokploy, not the Environment tab. They are baked in during the build.

**How you know it worked:** [Check which build is live](#check-which-build-is-live).

## Check which build is live

**What it's for:** proving a deploy really landed. The build number is not in the page addresses, so compare fingerprints: the list of script files the sign-in page loads changes with every build.

```
curl -s https://edit.infotainment.ams.com.kh/login \
  | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u | shasum
```

Run it before and after the deploy (use the Vercel address for staging). A different result means the new build is live. The same result means the old one is still serving.

## Update a WordPress plugin

**What it's for:** installing a new version of one of our plugins. The source lives in `docs/wordpress/`; see [Plugins](/admin/docs/plugins) for which is which.

1. Build the zip with the plugin's **folder inside it**, never the bare file:
   ```
   mkdir -p <scratch>/zip/ams-frontend-api
   cp docs/wordpress/ams-frontend-api.php <scratch>/zip/ams-frontend-api/
   cd <scratch>/zip && zip -qr ams-frontend-api.zip ams-frontend-api
   ```
2. In wp-admin: **Plugins → Add New → Upload Plugin**, choose the zip, then **Replace current with uploaded**.
3. On the Plugins page, check the version number changed and there is **only one copy** of the plugin.
4. Do one site, check it, then the next. Each site runs its own version.

> **Why the inner folder matters.** A zip with the file at its root makes WordPress install a second copy beside the old one instead of replacing it. Two active copies of the same plugin crash the site. If it happens, delete the inactive copy.

## Clear the WordPress page cache

**What it's for:** the public website keeps ready-made copies of its pages (AMS Cache). After a change, readers see the old copy until it is cleared or expires.

- **From the dashboard, nothing to do.** After every save of something live, the dashboard asks WordPress to clear the article, the homepage, its category pages and the landing pages. The small chip next to the editor's status shows how many old copies were cleared. If it reports a failure, the old copy stays until it expires on its own (up to 24 hours).
- **To check a page by hand,** open it while **signed out** of WordPress (a private window). Signed-in users are shown live previews, not the cache. The AMS Cache footer at the bottom of the page source shows when the copy was made: "Time to cache" and "Expires at" are in **UTC**, "Now" is **Phnom Penh time**.

## Fix blank ad slots

**What it's for:** ads show as empty boxes on the site.

There are two different causes. Find out which first.

1. **Our ad server (Revive) is broken.** Open the delivery address for one zone, `https://ads.ams.com.kh/www/delivery/asyncspc.php?zones=<zone number>`. If it errors or returns nothing for zones that have campaigns, one corrupt delivery-cache file is usually blanking every slot.
   **Fix:** in Dokploy, open the `revive-ads` app → **Open Terminal**, and delete the files matching `/var/www/html/var/cache/deliverycache_*.php`. Revive rebuilds them on the next request.
2. **The Damrei / Gamma campaigns have nothing booked.** Ask their ad address for the zone directly. An empty reply (HTTP 204) means no campaign is running for that zone. That is a sales question, not a technical fault.

## Check that scheduled posts will go out

**What it's for:** a scheduled article did not publish on time.

WordPress publishes scheduled posts with its own timer, WP-Cron, which runs when someone visits the site. It is switched on for all three sites (since September 2026).

1. Install the probe plugin `docs/wordpress/ams-cron-probe.zip`. **Do not activate it.**
2. Open the `cron.php` address given in the probe's file, with the key written in that file.
3. It lists the timer's waiting jobs. Scheduled posts in the past that are still waiting mean the timer is not running.
4. Delete the probe when done.

## Add a page to these Docs

1. Write the text in a new file `src/content/docs/<name>.md`. Start it with `# Title`.
2. Use `##` for sections (they make the "On this page" list), `###` below that, tables, and `> **Bold lead.** text` for a tinted note.
3. Add the page to the list in `src/lib/admin/docs.ts` (title, one-line description, group).
4. Never write a password, token or key into a Docs page. Say where it lives instead.
