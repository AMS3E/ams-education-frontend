# Known issues

Things we know are wrong, unfinished or risky, and where each one stands. "Parked" means it is understood and a fix has been described, but nobody has picked one yet. Security risks have their own page: [Security](/admin/docs/security).

> **Dates matter here.** Each status is as of the date given. Before acting on one, check the session log (`docs/session-log.md`) or ask Kimleng whether it has moved since.

## Infotainment

| Issue | What you notice | Status |
|---|---|---|
| **No edit lock** | Two people editing the same article at once: the last one to save wins, and the other's changes are lost without a warning | Parked (2026-09-23) |
| **Grey Yoast dots** | In wp-admin's article list, articles made in the dashboard show grey SEO and readability dots. Yoast only scores articles inside its own wp-admin editor. Readers and Google see the same title, description and share image either way | Cosmetic. Four options described, none picked (2026-09-28) |
| **Broken old links from before AMS Permalink** | An article whose category changed **before** AMS Permalink was switched on (2026-10-26) lost its old address. Links to the old address, for example on Facebook, give "page not found" | Not fixable automatically: the old addresses were never recorded. Since 2026-10-26, moves are saved and forwarded |
| **Old category-page addresses** | After the category renaming of 2026-10-26, the old address of a category page gives "page not found". Old **article** addresses are not affected | Forwarding rule added for entertainment only; the other 8 were recommended (2026-10-26) |
| **Landing pages keep old links** | The site's landing pages contain fixed links typed into them. When an address changes, those links go stale | Fix by hand in wp-admin when found |
| **Daily Feed filed by month** | Daily Feed's seasons in WordPress are month names, and 41 episodes sit in a month that doesn't match their release date (2 have no date). The Programs page's Misplaced tab lists episodes with no season or number | Re-filing the 41 is parked (2026-11-12) |
| **Leftover duplicate drafts** | A few same-title drafts from before the duplicate-draft fix (2026-09-23) may still be in the Drafts list | Safe to delete by hand. New ones no longer appear |
| **Khmer wording** | Some Khmer words in the dashboard were best guesses: the 24-hour clock, "N ដង" after numbers, សួស្តី vs សួស្ដី, and a list in session-log S67 | Waiting for Kimleng's check |
| **Non-admin roles not walked through** | The dashboard has been checked as an administrator. Editors, authors and contributors have not been clicked through screen by screen | Parked (2026-11-12) |

## Economy and Education

| Issue | What you notice | Status |
|---|---|---|
| **Behind Infotainment** | They lack the work since early November: the new look, bigger text, Profile page, Khmer translation, the season fixes, these Docs, and the Next.js security update (16.4.6) | Ports planned after testing on Infotainment |
| **TV Shows crash risk** | The fixes in AMS Frontend API 1.25.1 and 1.25.2 (a crashing TV Shows screen in wp-admin, first-season episodes missing from program pages) are on Infotainment only | Comes with the ports |
| **Economy: a forwarding rule must stay off** | In the Redirection plugin on Economy, the rule `^/pr/news/` is **disabled on purpose**. Switched on, it sends hundreds of PR articles into an endless loop | Leave it disabled |

## Limits we accept

| Limit | Why |
|---|---|
| Uploads on the **Vercel** staging copy stop at 4.5 MB | Vercel's free plan. Production on Dokploy has no such limit. Paid hosting was priced and turned down |
| A cleared page on the public website is slow for its **first** visitor | The cache rebuilds a page on its next visit instead of all at once |
| Numbers on the dashboard can be up to 5 minutes old | Adding up views is heavy work, so results are kept for 5 minutes. See [How the numbers work](/admin/docs/stats) |

## WordPress traps

These are not bugs in our work, but they catch people out.

- **Bulk edit in wp-admin can remove categories.** Editing several articles' categories at once in wp-admin's list can take categories off instead of adding them. Edit categories one article at a time, or in the dashboard.
- **Changing a published article's category changes its address.** For articles first published after AMS Permalink was switched on, the old address forwards to the new one. Older articles keep their address when re-saved.
- **Opening a page while signed in to WordPress shows the live version,** not what readers see. To check what readers get, use a private window.
