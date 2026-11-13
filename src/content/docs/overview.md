# How it fits together

Think of **WordPress as the newsroom's warehouse and shop front**. Every article, program, picture, user and view count is stored there, and the public website readers visit is WordPress itself. **The admin dashboard is a faster, cleaner office built in front of that warehouse.** It holds nothing of its own: every list you see is read from WordPress, and every save is written back into WordPress.

Two small plugins we wrote are the doors between the office and the warehouse. If WordPress is down, the dashboard has nothing to show. If the dashboard is down, the website keeps running and editors can still use wp-admin, slowly.

<!-- diagram:architecture -->

## Why the dashboard exists

wp-admin, WordPress's own back office, has become too slow to work in: **opening a page takes about a minute, and publishing an article takes 5 to 10 minutes.** The site loads about 60 plugins every time it does anything, and wp-admin asks it to do a lot on every screen.

The dashboard does the same jobs while asking WordPress for much less:

- **Reading** (article lists, search, the dashboard numbers) goes through the **AMS Fast Read API**. It skips WordPress's plugins and opens the database directly, so it answers in a fraction of a second.
- **Changing** content (saving, publishing, deleting) goes through the normal WordPress route, via the **AMS Frontend API**. That costs about 4 seconds a request, but WordPress still checks every permission itself.

> **WordPress is the real gatekeeper.** The dashboard hides buttons you are not allowed to use, but that is only a convenience. Every save is checked again by WordPress with your own account.

## The pieces

| Piece | What it is | Where it runs | Owner |
|---|---|---|---|
| WordPress site | The real website readers visit, plus all the content | The WordPress server, managed in aaPanel | AMS. Server maintained by MPTC |
| Admin dashboard | This app (Next.js), at `/admin` | Dokploy for production, Vercel for testing | AMS. Dokploy server maintained by MPTC |
| AMS Frontend API | Our WordPress plugin: sign-in, saving, programs, seasons, cache refresh | Inside WordPress | AMS (source in `docs/wordpress/`) |
| AMS Fast Read API | Our WordPress plugin: quick reads for lists, search and stats (`fast.php`) | Inside WordPress, called by its address, so it stays deactivated on purpose | AMS (source in `docs/wordpress/ams-fast-api/`) |
| Media files | Pictures and videos | `s3.ams.com.kh` | AMS |
| Ads | The ad server (Revive) plus Damrei / Gamma campaigns | `ads.ams.com.kh`, an app on Dokploy | AMS. Hosted on MPTC's Dokploy |
| Cloudflare | The `ams.com.kh` addresses (DNS) | Cloudflare | MPTC |
| Vercel | The testing copy of the dashboard | Vercel's free plan | AMS only. MPTC has no access |

> **Who is who.** **AMS** is us: Kimleng and the boss. **MPTC** is our partner that maintains the servers behind Dokploy and aaPanel. Kimleng has the Dokploy and aaPanel panels, but not the machines underneath (no SSH, no firewall); anything at that level is a request to MPTC.

## What happens when you publish an article

1. You click **Publish** in the dashboard.
2. The dashboard sends the article to WordPress with **your sign-in token**, so WordPress knows it is you and checks you may publish.
3. WordPress saves it. From that moment it is live on the public website.
4. The dashboard asks WordPress to **clear its page cache (AMS Cache)** for that article and the pages that list it, so readers don't see an old copy.

A **scheduled** article skips step 1 at the time it goes out: WordPress's own timer (WP-Cron) publishes it, and the cache is cleared by itself.

## Testing and production

| | Vercel | Dokploy |
|---|---|---|
| Role | **Testing.** Try a new build here first | **Production.** What the team uses every day |
| Address | `ams-infotainment-frontend.vercel.app` | `edit.infotainment.ams.com.kh` |
| How a build gets there | Sent by hand from a computer, no GitHub involved | From GitHub `main`, deployed by hand in the Dokploy panel |
| Owner | AMS only | AMS app on MPTC's server |
| Limits | Free plan: uploads up to 4.5 MB | The server's memory is tight: deploy one app at a time |

**The rule:** a change goes to Vercel first. Only after it has been tested there is it pushed to GitHub and deployed on Dokploy. Both talk to the same live WordPress, so **testing on Vercel still changes real content**.

## AMS3E: the three sites

The company runs three news sites, together called **AMS3E**. Each has its own WordPress site and its own copy of this app, in its own repository:

| Site | WordPress | Dashboard (production) | Repository |
|---|---|---|---|
| Infotainment | `infotainment.ams.com.kh` | `edit.infotainment.ams.com.kh` | `ams-infotainment-frontend` |
| Economy | `economy.ams.com.kh` | `edit.eco.ams.com.kh` | `ams-economy-frontend` |
| Education | `education.ams.com.kh` | `edit.edu.ams.com.kh` | `ams-education-frontend` |

**Infotainment is the original.** Economy was copied from it, and Education was copied from Economy. The copies share no history with it, so a new feature is built here first and then rebuilt in the other two.
