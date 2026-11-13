# How the numbers work

## The short version

Think of a **turnstile at the door of every page** on the WordPress site. Each time a visitor opens an article, a program or an episode, the turnstile clicks once. That turnstile is the **WordPress Popular Posts** plugin (WPP). It writes every click into two lists in the WordPress database:

- a **day-by-day list**: how many views each page had in each hour of each day. The charts, Top stories, Trending now and Most watched read this one.
- an **all-time total** per page. The Profile page's Total views reads this one.

Every views number in the dashboard is these clicks, added up in different ways. Nothing else counts views.

> **Only the WordPress site counts.** Opening articles inside this dashboard adds nothing. Views from before WPP was installed are not in any number.

## Dashboard: the top strip

| Number | What it counts | Source |
|---|---|---|
| Pageviews today | Every view on the WordPress site since midnight today: articles, programs, episodes and pages together. | Day-by-day list |
| Published today | Articles published since midnight. Editors and admins see the whole newsroom; authors see only their own. | Article count |
| Pageviews this week | The same as today's, from Monday 00:00 to Sunday night. A calendar week, not the last 7 days. | Day-by-day list |
| Articles published this week | Articles published from Monday. Same who-sees-what rule as above. | Article count |

## Dashboard: Article insights

| Number | What it counts | Source |
|---|---|---|
| Article views (the line) | Views of PUBLISHED ARTICLES only, per day. Programs and episodes are not in it; they have their own chart. | Day-by-day list |
| Articles published (the bars) | How many articles came out each day. | Article count |
| The total above the chart | The same two numbers added up over the period you picked (7, 30 or 90 days, or a custom range). | Both |
| Clicking a day | Opens that day: the 20 most-read articles of the day (any age), and the articles published that day with their views that day. | Day-by-day list |
| Published this week (list) | This week's articles. The number beside each is its views since it was published. | Day-by-day list |
| Top stories | The most-read published articles in the chart's period, whenever they were published. | Day-by-day list |
| Trending now | The most-read published articles in the LAST 24 HOURS. Fixed window: it does not follow the period switch, so it can overlap Top stories. | Day-by-day list |

## Dashboard: Programs

| Number | What it counts | Source |
|---|---|---|
| Program views (the chart) | Views of program pages, their episode-list page and every episode, per day. | Day-by-day list |
| Most watched | The same views added up per program over the chart's period: a program's own page + its episode-list page + all its episodes. | Day-by-day list |
| Clicking a day | Every program watched that day, ranked, episodes folded into their program. | Day-by-day list |

## Profile

| Number | What it counts | Source |
|---|---|---|
| Total views | The all-time views of every article you published, added up. Each person only ever sees their own. | All-time totals |
| Published | Your published articles. | Article count |
| This month | Your articles published since the 1st of this month. | Article count |
| Drafts | Your unpublished articles, including the ones waiting for review. | Article count |

## Timing

- **Days follow Phnom Penh time.** "Today" starts at midnight in Cambodia, whatever clock the server runs on.
- **Numbers can be up to 5 minutes behind.** Adding up views is heavy work, so each result is kept for 5 minutes and shared by everyone (today's numbers for 2 minutes). The Refresh button on the dashboard asks again; it can still show the kept result inside those minutes.
- **Profile numbers** are kept for 5 minutes per person.
- **Periods longer than 90 days** read a ready-made daily summary (one row per day) that the dashboard builds in the background a little after each visit. Days it hasn't reached yet are shown as not ready rather than as zero. Up to 90 days is always counted fresh.

## Why these numbers differ from Facebook, Google or the ad server

- WPP counts page opens on the WordPress site. Google Analytics counts visits and people, Facebook counts its own reach, and the ad server counts ads shown. They measure different things.
- Visitors whose browser blocks scripts may not be counted; some bots may be. What WPP skips (for example logged-in staff) is set in WordPress under Settings → WordPress Popular Posts.
- A post moved to the trash or back to draft leaves Top stories and the article chart (they count published articles only), but its old clicks still count in the whole-site Pageviews.

## For whoever maintains this

| Name in the database | What it holds | Read by |
|---|---|---|
| `popularpostssummary` | WPP: views per post per hour (the day-by-day list) | AMS Fast Read API: dashboard, dash-programs, dash-day |
| `popularpostsdata` | WPP: all-time views per post (the totals) | AMS Frontend API: my-stats (Profile) |
| `ams_daily_views` | Our daily summary: site, article and program views per day | AMS Fast Read API, windows over 90 days only |

Every table name starts with the site's database prefix. Details: `docs/project-context.md` and the headers of `fast.php` and `ams-frontend-api.php`.
