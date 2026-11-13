# Admin design system

The admin tool's visual language, as of the **2026-11-05 restyle** ("the
Facebook Tool look"). **Read this before styling any admin screen**, and use
it as the checklist when porting the look to the economy and education
dashboards (§10). Building a screen the canvas does not show? Follow §9.

Companion docs: `docs/project-context.md` (backend + operational traps),
`docs/session-log.md` (session-by-session hand-off).

---

## 1. The brief

The owner approved a design canvas (claude.ai artifact
`Atcon4BvdojPtVzgLrTZ5b`, pages `project/Main.dc.html` = Dashboard and
`project/Articles.dc.html` = Articles) and asked for the look of their other
app, the **AMS Facebook Tool** (`ams-ai/ams-facebook-tool`). Its real values —
`panda.config.ts` (colours, shadows, easings, durations) and `components/ui.ts`
(button, chip, icon tile, capsule toolbar, feature header) — are the source.
**Use those values, not guesses.** The canvas is the picture of the result, not
code to copy: screens are built from this repo's own primitives and real API
fields.

In one paragraph: a light gray ground (`#f4f4f5`) with **white cards that float
on it by shadow alone** (radius 16, no border); one **teal** for actions
(`#0F766E`; blue `#0485f7` until 2026-11-10, then the logo's berry `#A3154A`,
which read as "error", then the logo's plum `#7A2E73`, all on 2026-11-10);
**pill-shaped** buttons and switches; a floating sidebar card whose current
item wears the **logo's red → plum gradient**; big page headers with a gradient
tile; short ease-out motion; hover only on real pointers.

It replaced the 2026-08 "Aurora frame, Phoenix content" language (teal accent,
gutterless edge-to-edge panels, uppercase table headers). That language is
**retired**; the history lives in git and the session log.

**Kept from before:** the font (Plus Jakarta Sans for Latin, Battambang for
Khmer — `src/components/admin/font.ts`), the dark-mode mechanism (§3), every
data rule (real fields only), and the layout rules in §6.

**Owner's rule for this restyle:** if the design shows something the API does
not offer yet, it is **left out**, not faked. Left out on 2026-11-05:
- several categories / authors at once (fast.php's `category` and `author` are
  single ids, and a list there is silently read as its first id) — the filter
  menus are single-pick;
- counts beside the status switch (the list API returns one total per query);
- "Find by title" — the search also matches article text, so it is labelled
  "Search articles";
- sorting by Title (the API sorts by date or modified only);
- category names as links in the Articles rows (list rows carry names, not ids).

The canvas's "narrow to icons" button came in later the same day with the
island menu (§7): pinned / slim / floating, as in the Facebook Tool.

---

## 2. Colour

Everything lives in `panda.config.ts` under `semanticTokens.colors.admin` and
`semanticTokens.shadows.admin*`, consumed through **`ac.*`** in
`src/components/admin/tokens.ts`.

**`ac.*` values are `var(--colors-admin-…)` strings, not hex.** That indirection
IS the dark-mode mechanism: the admin applies most colour through inline
`style={{ }}` (Panda only extracts static `css()`), and an inline literal hex
cannot respond to a theme. A `var()` can.

**The token NAMES are the old ones on purpose.** ~750 call sites read
`ac.surface`, `ac.accent`, `ac.border`…; only the values changed, which is why
step 1 restyled every screen at once. New names were added only for things the
old palette had no word for.

### The palette (FB = the Facebook Tool token it comes from)

| `ac.` name | light | dark | FB token / note |
|---|---|---|---|
| `canvas` (page ground) | `#f4f4f5` | `#0b0b0c` | `ground` |
| `surface` (cards) | `#ffffff` | `#18181b` | `surface` |
| `fill` / `fillHover` | `rgba(24,24,27,.06)` / `.10` | `rgba(255,255,255,.08)` / `.13` | `fill` / `fillHover` — see-through gray: pill tracks, gray buttons, row hover, resting sidebar tiles |
| `surfaceHover`, `neutralTint` | = `fill` | = `fill` | old names, now aliases of `fill` |
| `surfaceSunken` | `#f4f4f5` | `#0b0b0c` | solid recessed fill (`surface2` / `ground`) |
| `surface3` | `#e4e4e7` | `#34343a` | `surface3` — bar tracks |
| `thumb` | `#ffffff` | `#3a3a40` | `thumb` — the picked pill in a switch |
| `rowLine` | `#ececee` | `#27272a` | `line` — hairlines between rows and cells |
| `border` | `#e4e4e7` | `#3f3f46` | `lineStrong` |
| `borderStrong` | `#d4d4d8` | `#52525b` | not in FB: one step darker on the same zinc ramp |
| `text` / `sub` / `muted` | `#18181b` / `#3f3f46` / `#5c5c66` | `#fafafa` / `#c4c4cb` / `#a9a9b1` | `ink` / `ink2` / `ink3`, each one step darker since 2026-11-12 (owner: "hard to read"; were `#52525b` / `#71717a`, dark `#a1a1aa` / `#8b8b94`) |
| `faint` | `#6e6e78` | `#92929a` | no FB twin; 5.1:1 since 2026-11-12 (was `#888892` / `#75757d`); also every placeholder |

**Text size (2026-11-12).** The admin text is 12.5% bigger than the px values written in code (14 -> 15.75). Every css() px `fontSize` compiles to `calc(Npx * var(--admin-text, 1))` (panda.config.ts `utilities.fontSize`), and `src/app/admin/admin-text.css` sets `--admin-text: 1.125` while the admin is on screen; the public site and sign-in stay at 1. A Normal / Large switch was built and dropped the same day: the owner kept Large for everyone. Field and text-button heights scale too; icons, the logo and chart axis text do not. For a size Panda never sees (inline `style`), use `textPx(n)` from tokens.ts.
| `accent` (fill) | `#0F766E` | `#0E7C74` | `primary` (teal since 2026-11-10; was blue `#0485f7` / `#2f97ff`) |
| `accentHover` | `#0B5F58` | `#0F8A80` | |
| `accentFg` (label on the fill) | `#ffffff` | `#ffffff` | `primaryInk` |
| `accentText` (links, picked) | `#0F766E` | `#5EEAD4` | the fill doubles as text in light (5.5:1) |
| `accentTint` | `#e6f4f2` | `#0f2e2b` | `accentSoft` — accent chips, picked rows |
| `good` / `goodTint` | `#15803d` / `#e3f6e8` | `#4ade80` / `#10291a` | `allow` / `allowSoft` |
| `warn` / `warnTint` | `#a15c00` / `#fef3dc` | `#f5b84f` / `#2f2310` | `review` / `reviewSoft` |
| `danger` / `dangerTint` | `#d0343a` / `#fdeaea` | `#ff7b7f` / `#3a1718` | `hide` / `hideSoft` (light text deepened) |
| `dangerFill` | `#d0343a` | `#c4362e` | destructive button fill, white on it |
| `data` / `dataSoft` | `#0D9488` / `rgba(13,148,136,.10)` | `#2DD4BF` / `rgba(45,212,191,.13)` | chart line / its wash: teal, the accent's family |
| `bar` / `barHover` | `#0D9488` / `#0B7468` | `#2DD4BF` / `#6FE3D2` | the articles bars: the same teal as the line (2026-11-10) / the hovered bar |
| `barSoft` | `rgba(13,148,136,.16)` | `rgba(45,212,191,.18)` | the soft teal the articles band fades into |
| `toast` / `toastInk` | `#18181b` / `#fff` | `#2a2a2e` / `#fafafa` | dark in both themes: chart endpoint tag |
| `focus` | `#0F766E` | `#5EEAD4` | focus rings wear the accent's text step |
| `overlay` | `rgba(9,9,11,.32)` | `rgba(0,0,0,.6)` | FB dialog backdrop |
| `cat2`–`cat4` | teal / amber / fuchsia | | unused today; spare categorical slots |

**Shadows** (FB values verbatim; in dark a faint light ring replaces the shadow,
since nothing shows a shadow on near-black):

| `ac.` name | use | FB token |
|---|---|---|
| `shadowSm` | every white card | `card` |
| `shadowMd` | menus, popovers, dialogs | `pop` |
| `shadowCardHover` | a card you click, on hover | `cardHover` |
| `shadowThumb` | the picked pill in a switch | `thumb` |
| `shadowField` | a white field on a white card (faint ring) | `field` |
| `tileGlow` | a **box-shadow** for the 52px gradient tile (a circle since 2026-11-10, as are the sidebar's 28px icon tiles); `none` in dark. A `filter: drop-shadow` until 2026-11-10, which painted the tile as a bitmap and made its rounded corners look jagged | `featureTile` filter |

**Brand and motion** (`tokens.ts`, plain values — same in both themes):
- `BRAND_GRADIENT` = `linear-gradient(135deg, #d52029, #58174d)` (the logo's
  red → plum, since 2026-11-10; was red → blue `#d31c17` → `#2c4192`) — the
  current sidebar tile and the page-header tile. Nothing else wears it.
- `motion.out` = `cubic-bezier(0.23, 1, 0.32, 1)`; `motion.press` 140ms,
  `motion.fast` 150ms, `motion.base` 200ms. `fade` = the standard colour /
  background / shadow transition string.

### Trade-offs, accepted with the design

- **White on the teal fill clears AA** (5.5:1 light, 5.1:1 dark; the dark
  fill is one step deeper than the chart's teal for that reason). The old
  blue (~3.6:1) did not.
- **`danger` text is `#d0343a`, not FB's `#e5484d`** — the FB value as text is
  ~3.9:1. The canvas uses `#d0343a` for "Trash"; same reasoning as `accentText`.
- **Chart colours (2026-11-10):** ONE teal for both plots, the views line and
  the articles bars (a soft blue and a dusty violet were tried for the bars).
  Same hue on purpose: the two never share a plot, the legend tells them apart
  by SHAPE (dot vs square), each row is labelled, the tooltip names both.

---

## 3. Dark mode and the theme switch

- Driven by `data-theme="dark"` on `<html>` — **the SITE's mechanism**, shared
  with the public site. Panda's `_dark` condition points at that attribute.
- **Three modes: Light / Dark / System** (owner's call, 2026-11-05). **System
  follows the OS `prefers-color-scheme`, live** — it replaced "auto", which
  followed the clock (dark 18:00–06:00). A stored `"auto"` is read as
  `"system"`, so nobody's saved choice breaks.
- The rule lives in **three places that must stay in step**, all writing the
  `ams-theme` localStorage key:
  1. `src/app/layout.tsx` — the pre-paint `themeInit` script;
  2. `src/components/layout/ThemeToggle.tsx` — the public header's icon toggle
     (light → dark → system, monitor icon);
  3. `src/components/admin/ThemeControl.tsx` — the admin's pill switch.
- Both toggles read the stored mode with `useSyncExternalStore`, not an effect
  (the repo's React-compiler lint forbids setState in an effect, and the effect
  version renders once with the wrong value). Both also listen to the OS
  `change` event while the mode is System.
- Dark values are **selected steps, not an inversion**, and shadows have their
  own dark values.
- `color-scheme` is set per theme on `:root` in `globals.css`, so native
  controls (`<select>` popups, date pickers) follow the theme.

**Known limit, decided:** the Gutenberg article editor keeps a **light canvas**
in dark mode, with dark chrome around it — WordPress's block-editor
stylesheets are light-only and unlayered (see `gutenberg-overrides.css`).

---

## 4. Motion and hover

- Short (≤ 200ms for most, 300ms ceiling), **ease-out** (`motion.out`). The
  one longer move is the island's shape change (380ms on the drawer curve,
  §7) — a drawer, not a control.
- ⚠ **In `css({ })`, write motion as Panda tokens:** `"token(durations.adminFast)"`,
  `"token(easings.adminOut)"` (defined in `panda.config.ts`: `adminPress` 140ms,
  `adminFast` 150ms, `adminBase` 200ms, `adminPanel` 380ms, `adminPanelExit`
  260ms; `adminOut`, `adminDrawer`). Panda reads css() at build time and
  **silently drops** a value pieced together from a constant
  (`` `transform ${motion.press}` ``) — measured 2026-11-05: none of them had
  reached the CSS. `motion` / `fade` in `tokens.ts` are for inline styles and JS
  only.
- Buttons, nav rows, filter buttons: a slight **press scale (0.97)**, behind
  Panda's `_motionSafe`, so it is off under reduced motion.
- Menus and popovers open with **`adminPopIn`** (160ms scale-and-fade, keyframe
  in `panda.config.ts`); under reduced motion, `adminFadeIn` only.
- **Hover only on real pointers:** use the **`_pointerHover`** condition
  (`@media (hover: hover) and (pointer: fine)`), defined in `panda.config.ts`.
  It is a NEW name so the public site's `_hover` is untouched. Touch devices
  fire `:hover` on tap and leave it stuck; `_pointerHover` never fires there.
  New admin code should use `_pointerHover`, not `_hover`. Where a hover
  REVEALS something (Articles row actions), add `@media (hover: none)` to show
  it permanently on touch.

---

## 5. Primitives

### `src/components/admin/ui.tsx` — every screen composes these

**Shell**
- `Surface` (aliases `Card` / `BentoCard`) — the white card: radius 16,
  `shadowSm`, no border, `overflow: hidden`. `hover` adds the card-hover lift.
- `PageHeader` — **the gradient tile + 34px title + one line + actions at the
  right**, on the gray ground (not in a card), 20px below. The tile's icon comes
  from the menu (`nav.ts → iconForPath`) by the current path, so a screen never
  names it; pass `icon` only for a screen the menu does not know. The title block
  grows/shrinks from a 360px basis, so a long subtitle wraps instead of pushing
  the actions onto their own line. `trail` still renders a breadcrumb above.
- `PageTitle`, `BrandTile` (the gradient square with a white line icon),
  `CardHeader` (17px title + 13px sub + actions), `Breadcrumb`, `SkelTile`.

**Controls**
**The work-tool look (owner's pick "D · Blend, no lines" + "Polished",
2026-11-12, off the preview "ERP Look Options"; references: ERPNext and the
Vercel dashboard).** Compact and exact: 6px corners on buttons and fields,
34px fields, 32px buttons, 13px labels, required/optional marked, dialogs
with no divider lines. The pill switches and tabs (`Segmented`, `segTrack`,
`PageTabs`) and the toolbar filter chips keep their pill shape on purpose
(owner: "don't touch the menu tab").

- **Two button families, by place** (owner, 2026-11-12): OUTSIDE a form
  (page headers, toolbars, empty states, cards, the poster wall) buttons are
  PILLS, 30 / 36 / 40px, 14px, a gray see-through `secondary`; INSIDE a form
  they take the work-tool look below. "Inside" = under an element with
  `data-form`: Dialog, Drawer, ConfirmDialog, Popover, MediaPicker,
  `FormCard`, `SaveBar`, `Surface form` (the Media / Tags / Categories edit
  panels) and the article editor. `<FormArea>` marks any other form. The
  same `Button` switches by itself (`[data-form] &` rules); a screen never
  picks. Picture buttons follow it too (round on a page, radius 6 in a form).
- `Button` in a form (primary / secondary / ghost / danger / dangerGhost ×
  sm 28px / md 32px / lg 40px) — radius 6, 13.5px medium. `primary` = teal
  fill; `secondary` = white with a 1px `borderStrong` edge; `ghost` = words,
  gray fill on hover; `danger` (red fill) is for confirm boxes; `dangerGhost` is a
  quiet red action that is NOT a delete. Every button carries
  `data-variant` (the Dialog footer orders them by it on a phone). `busy`
  swaps the icon for the `Spinner`. `buttonClass()` for real links.
- `DeleteButton` — THE way to delete or trash anything (owner, 2026-11-12:
  "a standard for all delete"). Two-step, no confirm box: the first click
  arms it (solid red, "Click again to …") for 3s, a second click inside that
  window does it; it disarms on its own, on blur and on Escape. Say what is
  lost in `armedLabel` ("Click again: 12 stories lose it", "Click again to
  delete for good"). Looks: `button` (outlined, dialog footers / side
  panels), `text` (a table row's Trash), `icon`, `picture` (on a
  thumbnail). A refusal is shown by the caller (beside it, or a `Toast`).
  `ConfirmDialog` is left for other "are you sure" moments (publish, take a
  live page down, create a collection).
- `IconButton` — 28 / 32 / 40px, radius 6; `iconButtonClass()` for a link
  (the editor's Back and Preview). Every × on a panel, popover or dialog is an
  `IconButton size="sm"`.
- `TextButton` / `textButtonClass()` — words that underline on hover, for an
  action a pill would outweigh: Replace / Remove under a picture, "See all",
  a table row's Edit · View · Trash. Tones accent / ink / muted / danger /
  picture (white, on a dark card); sizes sm 12.5px semibold, md 13.5px.
- `Spinner` — the one busy ring (`adminSpin`). An icon that spins (Refresh)
  uses the same keyframe.
- `Input`, `Textarea`, `fieldClass` — the outlined field, compact: a 1px
  `borderStrong` border (`muted` on hover), radius 6, 34px tall, 14px text,
  white in light / set-in `canvas` in dark, a teal border + 3px `accentTint`
  glow on focus, 16px text on coarse pointers (iOS zoom). Built from
  `fieldLook.ts` (sign-in uses it directly for its 50px icon boxes). Native
  `<select>`s use `fieldClass`. `SearchInput` wears the same border at 34px
  (or `round` at 40 in a pill capsule).
- `Field` — label 13px medium ink, then `required` (a red `*`), `optional`
  (the word), `info` (a (!) `InfoTip` whose dark tip shows on hover / focus /
  tap: for a note people need once, instead of a caption line). `hint` stays
  a 12px caption under the field for what they need every time.
- `Checkbox` — a real `<input>`, 18px, inset ring, accent (teal) when ticked.
- `Segmented` — the pill switch: `fill` track, picked pill = `thumb` +
  `shadowThumb`. `segTrack` / `segButton` / `segOnStyle` build the same switch
  out of links (Articles / Categories / Tags) or mix in another control (the
  dashboard's Custom).
- `Field`, `FormCard`, `FormGrid`, `SaveBar` — unchanged anatomy, new skin.
- `SearchInput` (Dropdown.tsx) — every search box, `round` in a pill toolbar;
  takes `onKeyDown` (Enter-to-add) and `ariaLabel`.
- `RemovableChip` — a picked value with its own × (the editor's tags).

**Data**
- `StatusPill` (22px chip with a dot; `label` overrides the word, e.g. pending →
  "In review"), `Badge`, `IconTile` (FB iconTile: 36px / radius 10, tones
  neutral / warn / good / accent / danger — only where the icon carries
  meaning), `Table` / `Th` / `Td` / `Tr`, `EmptyState`, `TableFooter`.
- Tables: **sentence-case** headers, 13px medium `muted`, 44px tall, no fill;
  cells 12px × 16px with **24px at the card's two edges** (`Table` does this);
  rows split by `rowLine`; row hover = `fill` on real pointers.
- `EmptyState` — a white tile on a soft gray disc, 15px title, 14px body, an
  optional action button.
- `GroupHeading` — the §9 group heading (title 15px semibold, count 13px muted,
  hairline to the edge); both slots take nodes, so either can be a button or a
  link. First used by Categories.
- `SavedPill` — the §9 "✓ Saved" pill for auto-saving forms (bottom-centre,
  dark in both themes); the screen owns the ~1.6s timer. First used by Media's
  alt text.
- `Toast` — the editor's blocking warning: the SavedPill's dark bottom-centre
  look with an icon, a sentence and a ×. No coloured edge stripe (rejected).
- `Panel` / `Cell` / `panelClass` — the old gutterless grid. No program screen
  uses it any more (2026-11-05); do not use for new work.

**On a picture** (2026-11-12: was hand-copied in six screens, in four sizes
and four shades) — white ink on artwork, where theme colours would vanish:
- `PictureButton` — round icon button; `dark` on a photo, `glass` on the dark
  viewer; sm / md / lg.
- `pictureButtonClass("white" | "glass" | "dark")` — a text pill on a picture
  (the poster's Episode / Edit / View; the program card's View on site).
- `PictureLabel` — not clickable: Draft / In review on a poster, the play mark;
  `compact` = the thumbnail's corner tag (E4, 24:10).
- `pictureSlotClass` + `ReplaceStrip` + `PictureSlotEmpty` — the "pick a
  picture" box (program poster / background, episode thumbnail, featured
  image, menu icon): radius 12, lifts on hover, "Replace" strip at the foot.
- `AddTile` — the last cell of a picture grid (Upload, New program).
- `FrostedBar` — the name bar on Programs, Media and media-picker tiles. "Fading frost" (owner, 2026-11-12): the blur and dark tint fade in from nothing, no top edge; leave about 40px of top padding for the fade. The words are not masked.
- `Lightbox.tsx` — THE full-screen picture viewer (Media, episode thumbnail).

**See them all:** `/admin/components` (admins only, not in the menu) draws
every primitive above with the real components. Add a specimen there when you
add one here.

### Other shared files

| file | what |
|---|---|
| (sidebar modes) | Since 2026-11-10 a wide screen (1024px+) always shows the docked sidebar, full or narrow; the floating round menu is for phones and small tablets only (no unpin, no "pin to the side"). A browser that had saved "float" gets the sidebar (`useNav` parseMode). |
| `tokens.ts` | `ac.*`, `BRAND_GRADIENT`, `motion`, `fade`, `statusColors()` |
| `nav.ts` | THE menu (items, caps, groups) + `navItemOwns()` + `iconForPath()` — read by the sidebar AND the page header |
| `icons.tsx` | line icons as single path strings; the nav set is the restyle's rounded (Lucide-shaped) set. Every sub-path starts with an absolute `M` |
| `brand.tsx` | `cornerDotsClass` (2026-11-12): the plum dot grid fading from a card's top-right corner, on the sign-in card and the sidebar head (which has no tinted box any more); the caller sets position and size. `BrandLockup` (since 2026-11-10: the logo's serif AMS letters, no box, in the red → plum `markFrom`/`markTo` gradient via a CSS mask, + `SITE_WORD` as live text; the sign-in card side by side; the sidebar head `stacked` = "D": AMS over the wordmark at the same letter height, both in the gradient, one 28px button to its right: Narrow on the desktop sidebar, Close on the floating menu), `BrandMark` (alone: the closed floating button, 12px), `SITE_NAME` (tab titles), `SITE_WORD`, `BRAND_MARK` (`/ams-logo.svg`, the picture; no longer drawn in the shell). Narrowed, the top of the rail is an always-visible 40px expand button (`slimExpandButton`): a circle with a 2px red → plum gradient RING on the card colour and the » in the full gradient (masked), a faint tint inside on hover, tooltip "Expand". Tried and dropped the same day: a round button clipped on the rail's edge (broke the card's shape) and the AMS letters turning into » on hover (too hidden) |
| `shell/AdminShell.tsx` | the frame: the island + the page beside it; page padding, none for editor routes (§6, §7) |
| `shell/Island.tsx` | the island menu: float / pinned / slim (§7) |
| `shell/useNav.ts` | the mode, remembered; `SIDEBAR` sizes; small stores (`useStoredValue`, `useMedia`, `useMounted`) |
| `shell/useIslandSpot.ts` | the six spots, drag, throw, phone rule, the glide |
| `shell/islandStyles.ts` | the island's styles (the 36px column) |
| `shell/SlimTip.tsx` | the slim sidebar's name tooltip (portal) |
| `ThemeControl.tsx` | Light / Dark / System; `vertical` = stacked icons for slim |
| `AccountMenu.tsx` | the signed-in person at the island's foot; the menu is a portal (`data-popup`), up from the row or right of the avatar in slim |
| `Popover.tsx` | THE popover shell (portal, placement, close rules, pop look) + `optionClass`, `popSearchClass`, `popHeadClass`, `popFootClass` |
| `FilterMenu.tsx` | `FilterMenu` (searchable list, single pick) and `DateFilter` (presets + From/To) — quiet button → accent chip with × |
| `DateRangePopover.tsx` | `RangeFields` (From / To / Cancel / Done), `DateRangePanel`, `DateRangeControl` (the "Custom" pill), `fmtRange` |
| `Dropdown.tsx` | `Dropdown` (gray pill trigger + menu with a check on the picked row), `SearchInput` (FB field), `PrimaryButton` (accent pill) |
| `RefreshButton.tsx` | since 2026-11-10: a status line UNDER the button ("Updated 1m ago" / "Updating…", 12px `muted`, no dot; its 118px slot is reserved so wording changes and the first load never shift the header) and a separate WHITE "↻ Refresh" pill (36px, `shadowSm`, `shadowCardHover` on hover) whose icon spins while it works. Was one grey pill reading "Refresh · updated Xm ago"; a round icon-only button (grey, then teal) was tried |
| `charts.tsx` | `TrendPanel`, `ShareRule`, `Delta` (+ unused `Sparkline`, `RankBars`) |

---

## 6. Layout patterns

**The page.** Gray ground; the island (§7) on the left or floating over it.
`AdminShell` moves the page over by the sidebar when docked (`16 + 288` px
pinned, `16 + 72` slim, `0` floating — a `--nav-space` padding that slides in
step with the sidebar), then pads it **16px at the top in every mode** (level
with the sidebar card's top) and 16 / 24 / 32px at the sides (below 768 /
from 768 / from 1280). Below 640px it leaves 88px at the bottom so the page
scrolls past the island resting there. A screen is: `PageHeader` → (toolbar)
→ one or more `Surface` cards with 16–20px between them.

**Editor routes run edge to edge** (`/admin/articles/<id|new>`): their bars stick to the top of the window and
their columns are sized against the full viewport height, so `AdminShell` gives
them no padding (they still move over for a docked sidebar). Change `isEditor()`
there if a new editor route appears. Floating at its default top-centre spot,
the island sits over the middle of the editor's top bar, which is empty there.

**The capsule toolbar** (FB `capsule`): one white pill-ended card
(`radius 26`, `padding 6`, `shadowSm`) holding a screen's tools, as wide as what
it holds; it wraps on a narrow column. **The screen's primary action ("New
article") sits on the same row, at the right edge, outside the capsule** (it
drops to its own line, still on the right, when the row is too narrow — at
1440px with the sidebar pinned it does). A screen whose side panel already
holds the create form (Categories, Tags) has NO header create button.
Articles: status switch → search →
Category / Author / Date → "N results · Clear all" while filtering (status is
not "filtering" — it has its own visible state).

**Filters** (`FilterMenu`, `DateFilter`): unused = a quiet text button (icon,
label, chevron; gray fill while open). Used = an **accent chip** (`accentTint` /
`accentText`) naming the pick, with an × that clears it; clicking the chip
reopens the menu. Menus: search box on top (Enter takes the first match), rows
with a check on the pick, "Clear" in the foot when something is picked.

**The table screen** — `PageHeader` → toolbar → `Surface` wrapping `Table` →
`TableFooter`. Reference implementations: **Articles** (`ArticlesView.tsx`) for
the compact two-line WordPress list; `users/UsersView.tsx` for a plain list.

**The Articles row** — every row exactly two lines, cells top-aligned:
- line one: title, one line, cut with "…", full title in `title=`; accent on
  hover;
- line two: **Edit | View | Copy URL | Trash** (Trash in `danger`), 20px tall,
  hidden until row hover or keyboard focus-within, **always shown on touch**;
  its space is always kept, so rows never jump;
- thumbnail 62 × 46 (exactly the two lines: 24 + 2 + 20), radius 8;
- Category: 13px, two lines max; Author: English name, Khmer under it (split
  from WordPress's `Khmer | English` display names); Date: "5 Nov 2026" with
  "Today" / "Yesterday" / "10 days ago" under it (scheduled rows add the time);
  Status chip.
- The same hover resolves the row's real permalink (S54) — keep that wiring.

**The dashboard** (owner rework 2026-11-10) — header → the **strip** (one
card, four numbers split by hairlines, two-by-two under 900px: Pageviews today
· Published today · Pageviews this week · Stories published this week, each
with its date; the week is Monday–Sunday; NO "vs before" chips — removed by
the owner as discouraging) → `GroupHeading` **Articles** → **bento** (article
chart 2fr, article views + stories bars, beside "Published this week" 1fr,
stacked under 1180px) → **pair** (Top stories / Trending now; the age reads
"published 2 months ago") → `GroupHeading` **Programs** → **bento** (program
chart, views only, no bars, its own period switch, beside Most watched).
Sections never mix: article numbers in Articles, program numbers in Programs;
only the strip's pageviews are whole-site and say so. "Needs you" and "Right
now" were cut by the owner — do not bring back. Card titles 19px (17px in the
ranked cards), sub 13–14px.

**The document sheet (the article editor)** — unchanged: the Gutenberg canvas is
a page lying on the tool (768px column, white sheet). Paint previews of
published output with the **published** palette (`publishedPageBg`), not an
admin token; anything "recessed" on the sheet uses `surfaceSunken`; no
`overflow: hidden` on the sheet.

**The editor's chrome (2026-11-10, floating-card layout)** — styling only, no
control moved: writers find things by position. The editor gets the 16px side
gutter (AdminShell `bleed`). The top bar (ArticleEditor) and the band
(GutenbergEditor) are the top and bottom halves of ONE rounded card; each sits
in a sticky wrapper painted `canvas` (16px above the bar, 12px under the band)
so the document never shows through the gaps. The block library (left) and
the Post/Block panel (right) are rounded `shadowSm` cards sticky at 140px,
ending 16px above the window's bottom; EditorSkeleton draws the same shape.
The + button is a 10px-radius accent square; open, only its ICON turns 45°.
The accent is for actions only: Publish, +, tab underlines, ticked boxes, focus.
Side-panel values (Status, Author, Template) are ink, accent on hover.
WordPress's own `--wp-admin-theme-color` family is set to the teal on
`.ams-gb` (gutenberg-overrides.css), which recolours the selected-block ring,
the inserter's tabs and hovers; the inserter's search is the admin's pill
field and its block tiles hover in a 12px-radius accent tint.
**Quiet scrollbars, admin-wide** (2026-11-10, `src/app/admin/quiet-scrollbars.css`,
keyed on the layout's `data-admin-root`): every scroller, the PAGE's own
scrollbar included, is thin on a clear track, `border` thumb at rest (the page
one `borderStrong`), `faint` while pointed at. The public site is untouched.

Rules that still hold:
- **The row is never the link** — a `<tr>` cannot be an anchor; the title cell
  carries it. (A card in a GRID is the opposite: the whole card is the anchor.)
- **A footer with no pager still gets a `TableFooter`**, carrying the count.
- **Inline cell editors don't use `Input`** (a 36px control in a 12px-padded
  cell makes the row jump) — see `cellInput` in MenuManager / CategoryManager.
- ⚠ **A menu drawn OVER a card cannot be laid out INSIDE it.** `Surface` is
  `overflow: hidden`, so every menu and popover is a portal into `<body>` at a
  fixed position measured in the CLICK handler (never an effect), flips above
  when cramped, re-declares the admin font (the portal renders outside the shell
  that declares it), and closes on scroll / resize / Escape / click-away. Use
  `Popover.tsx` for anything new. Overlay z-index ladder: dropdown / popover
  1000010/11 > Gutenberg popovers 1000001 > drawers 1000 > ConfirmDialog 120 >
  screen modals 100; the media dialog (1000050) and the editor toast (1000060)
  stay on top.
- **`<select>` stays native** inside forms, on `fieldClass` geometry.
- ⚠ **`<option>` indentation must use NON-BREAKING spaces** (`INDENT` in
  CategoryManager) — a `<select>` collapses ordinary leading whitespace.

---

## 7. Chrome — the island menu

The admin's only navigation: the **AMS Facebook Tool's island**
(`ams-facebook-tool/components/Island.tsx`), ported without Base UI the way
the e-menu shell did it (`e-menu/src/components/shell/`). Files in
`src/components/admin/shell/`; the menu itself (items, caps, groups) is
`nav.ts`.

### Three modes (`useNav.ts`), remembered in this browser

Keys: `ams-admin-nav` (mode) and `ams-admin-island` (spot). A first visit is
**pinned**.

| mode | what it is |
|---|---|
| **Pinned** | a white card **288px** wide, **16px** from the window's edges, radius **24**, the soft card shadow (`shadowSm`), full window height. Top right: **Unpin** (→ float) and **« Narrow** (→ slim), side by side. |
| **Slim** | the same card narrowed to **72px**, icons only. Each icon shows its name in a tooltip to the right on hover (real mouse, 200ms rest) or keyboard focus (`SlimTip`, a portal). A count becomes a small red dot on the tile's corner. **» Expand** sits right under the logo, centred. The theme switch stacks vertically (sun / moon / monitor) above the avatar. |
| **Float** | a round **48px** button with the AMS logo, floating over the page (no room reserved; the page starts 16px from the top). Pressing it opens the same menu as a **320px** panel with **Pin to the side** in its head (hidden below 1024px) and a close ×. It closes on Escape (focus returns to the button), a press outside, or picking a page. |

**Below 1024px it always floats** (Pin hidden), whatever was saved. **Below
640px it rests only along the bottom:** a top spot shows at the bottom of the
same side, and the saved spot is kept for wider screens.

### The 36px column

Every icon's centre sits **36px from the card's left edge** in all modes — 12px
panel padding + 10px row padding + half a 28px tile (the logo, the menu tiles,
the avatar, and slim's » and theme switch). Slim is exactly 2 × 36, so
narrowing just **clips the labels** (they fade out as it narrows); the icons
never move. Group labels ("Content", "Site") also fade in slim but keep their
height, so the icons do not move up or down either.

### Drag (`useIslandSpot.ts`)

The floating island can be dragged; let go and it glides to the nearest of
**six spots** — top or bottom (halves of the window) × left, centre or right
(thirds) — remembered. A press that moves **less than 6px is a tap**, not a
drag. A quick **throw is projected 180ms ahead** at release speed to pick where
it lands (speed from pointer positions, not `movementX`, which some browsers
and synthetic input leave at 0). It **opens toward the screen**: from a bottom
spot it grows upward, from a right spot it grows to the left. Default spot: top
centre.

### Motion

- The circle stretches into the panel, and the panel stretches into the
  sidebar, **as one shape** — the corner stays 24px (a full circle at 48px), so
  only width and height change. **Opening / pinning / narrowing: 380ms on
  `cubic-bezier(0.32, 0.72, 0, 1)`; closing: 260ms ease-out**
  (`token(easings.adminOut)`).
- Changing place (drag, pin, unpin) glides the island from where it was drawn
  (420ms on the drawer curve).
- **The page slides over in step** when the sidebar pins, narrows or unpins
  (`padding-left`, same 380ms drawer).
- **The current page's pill slides** between rows (200ms ease-out). Rows are
  not evenly spaced (group labels), so its offset is measured.
- **Nothing animates on the first paint:** `data-animate` is set two frames
  after mount, so a saved mode is simply there on arrival. The island stays
  invisible until the saved spot is read, so it never shows at the default and
  jumps.
- **Reduced motion:** no size, slide or glide — only fades.

### Look and behaviour details

- The island is a card: **white in light, the card gray in dark** — never
  always-black. Docked it wears the card shadow; floating, the pop shadow.
- Head: the AMS mark (`/ams-logo.png`, 28px, radius 8) + `SITE_NAME` (fades in
  slim) + the mode buttons (round 30px ghost buttons, `pinSide`, `floatOut`,
  `narrow`, `widen` icons — the FB tool's shapes).
- Rows: 44px, radius 12, 15px medium. **28px tile** at rest = `fill` with a
  `sub` icon; hover (real pointers) darkens row and tile. **Only the current
  page's tile turns into `BRAND_GRADIENT` with a white icon** (a second layer
  fading in over the gray one); the sliding pill (`fillHover`) is the current
  row's background.
- Counts: `Island` takes `counts` (by menu href) and draws a red pill beside the
  label, a dot on the tile in slim. **Nothing feeds it yet** (owner's call
  2026-11-05).
- Foot: the Light / Dark / System switch (vertical icons in slim), then the
  person (`AccountMenu`).
- **Menus that open from inside the island render in a portal** (the account
  menu, the slim tooltips), or the island's rounded clip would cut them off.
  The account menu carries `data-popup`, so a press in it does not count as
  "outside" for the floating panel.
- Capability-filtered as before: an item drops out without its cap, a group
  without items disappears.
- z-index 35: over the page and its sticky bars (editor bar 30), under dialogs
  (100+), popovers and Gutenberg's overlays.

---

## 8. Charts — the rules that shaped them

Follow the **dataviz skill** (load it before writing chart code).

- **NEVER a dual axis.** Pageviews (thousands) and stories published (single
  digits) are **two stacked plots sharing one x-axis and one crosshair** — the
  line plot (220px) and, right under it, a teal heat strip of articles
  (one cell per day).
- **A legend above every chart** (views dot, Articles square). Single-series
  charts carry one too since 2026-11-10 (owner: Program views matches Article
  views), though the dataviz rule only requires it from two series.
- The line: 2.25px `data`, `dataSoft` wash, monotone smoothing (smooths the
  drawing, never the data). Grid: solid hairlines at 0 / ⅓ / ⅔ / top, a clean
  step (`niceStep`), labels in `muted`, baseline `border`.
- **Today is in progress:** when the last point is today (site clock), its
  segment is dashed and the endpoint carries the one direct label, "Today so
  far · N", in a dark `toast` tag. The last x label reads "Today".
- Articles row (was "Stories") = a HEAT STRIP (owner, 2026-11-10, back to
  the 2026-11-04 squares after bars, waves and bands were tried). One cell per
  day, 2px surface gap (1px when narrow), 8px under the views baseline, 36px
  tall; the cell is `bar` teal at 30% for one article up to 100% for the
  busiest day (one hue, a sequential encoding); a day with none is a `rowLine`
  grey cell, never a hole; the hovered day is solid `barHover`. Clipped to the
  first and last day's centre like the views area (half cells at the ends).
  Its own strip, never inside the views plot. Exact counts in the tooltip.
  Wording on this card is "articles published", not "stories".
- Crosshair spans both plots and snaps to the nearest day for pointer **and**
  arrow keys; the tooltip (white, `shadowMd`) gives that day's exact numbers.
- The strip's change chip (`Delta`): a gray pill with a coloured arrow (green
  up, red down) and the percentage, then the comparison in quiet words.

---

## 9. House rules for new screens

For the screens the canvas does not show (Media, Programs, Menus, Users,
Roles, SEO, Settings, Profile, the editors, login). They come from the AMS
Facebook Tool, where the owner approved them over many rounds.

### Patterns

| pattern | rule | build it with |
|---|---|---|
| **Side panel** | A white card on the right, **320px** wide (**360px** for a tool such as a tester). Sticky while the page scrolls (`top: 16px`), its top level with the section's top, its outer edge on the content edge — never floating mid-page. **Below 1280px it moves above** the main content. | `Surface` in a two-column grid (`minmax(0,1fr) 320px`, 20px gap), `position: sticky` on the panel. **Reference: Categories** (`articles/CategoryManager.tsx`) |
| **Group heading** | Title **15px semibold** + count **13px `muted`** (tabular figures) + a **1px hairline (`border`) running to the edge**. Over groups of cards or rows: a month, a day, a group of settings. | `GroupHeading` (`ui.tsx`). Reference: Categories |
| **Auto-saving form** | **No Save button.** The header line says "Changes save on their own". After each change a small **"✓ Saved" pill shows bottom-centre for ~1.6s**. A save that fails rolls the field back and says so. | `PageHeader` `sub` (or a hint under the field) for the line; `FormCard` / `Field` for the fields; `SavedPill` for the pill. Reference: Media's alt text (saves when the field loses focus; a refusal puts the old text back). `SaveBar` stays for forms that keep an explicit save |
| **Dialog** | Centred, radius **14**, the **pop shadow** (`shadowMd`), no border and **NO divider lines** (none under the header, none above the buttons); the sign-in card's **plum dots** in the top-right corner (`cornerDotsClass`); a 17px title, one muted line under it and an optional `badge` (the saved status, a `StatusPill`); the page dims behind (`overlay`); it **fades in and grows from 96%**; **full screen on a phone**, where the footer's buttons **stack** (main action full width on top, then Cancel, then the delete as words) and stay pinned while the form scrolls. Drawer and ConfirmDialog wear the same look. | `Dialog.tsx` (`layer="top"` to open over the article editor or another dialog). `ConfirmDialog` follows the rule since 2026-11-12 (460px, shared `Button`s). Small menus are not dialogs: use `Popover`; a menu that must stay in flow under its field (the editor's tags, author, Status & visibility) uses `popPanelClass` + `optionClass` |
| **Empty / failed state** | Says what is missing and what to do. | `EmptyState` (icon, title, body, optional action) |
| **Read page + edit dialog** | For a thing people LOOK AT more than they edit (a program): the page shows it read-only — no form fields on the page — and an **Edit** button opens a **centered dialog**: up to 860-940px wide, at most the window height minus 48px (the Dialog look above). Footer: the two-step **Move to trash…** at the LEFT, Cancel + Save at the right. **Media column on the LEFT** (owner's plan, 2026-11-12, preview "Program Form Layouts"): from 720-760px the picture sits in a fixed column, the fields beside it; one column below, picture first. Program = the **poster only** (180px column; the label row "Poster · 1080 × 1873" is the poster's exact width); the background picture is no longer offered (WordPress's new program page doesn't show it; the saved id goes back untouched). Episode = **thumbnail + player** (300px column), both always 16:9 so nothing jumps when a picture is picked or a link pasted. **No section headings** in these forms; required/optional marked; one-time notes as (!) tips. Save is optimistic: the dialog closes, the page shows the new values at once, and a refusal reopens it with what was typed and the reason. Escape and a click on the dimmed page close it, except while a confirm or the media picker is open over it. | `Dialog.tsx`. Reference: the program page (`programs/ProgramHero.tsx` + `ProgramEditDialog.tsx`, episodes in `EpisodesList.tsx`). `Drawer.tsx` is still used by Menus, Users and Roles |
| **Capability matrix** | For "who can do what" (Roles): areas down the side with a one-line hint, roles across the top (most capabilities first; "N users" under each links to Users filtered), and in each cell a plain answer with a three-step meter — the words carry the meaning, the meter makes it scannable. Click a role → a drawer with the same answers plus every capability in plain words under group headings. No raw capability names in the table. Pointing anywhere in a column tints the whole column; the area column is pinned while a narrow window scrolls. Roles sits under the **Users** menu item behind a **People | Roles** header switch (`UsersTabs`, like `ArticlesTabs`); a person's role on People opens the same role drawer. | Reference: `users/RolesScreen.tsx`, `users/RoleDrawer.tsx`, `lib/admin/role-matrix.ts` |
| **Sortable card grid + stage** | For an ordered set of visual items the public site shows in a row (the program-icon strip): ONE grid of cards in site order, numbered, no table and no separate preview. Above it a **stage**: a black band drawing the row as the site does; pointing at a card (or a stage logo) lights that one up and dims the rest. **Drag** is a pointer drag (mouse/pen; touch scrolls): the card floats under the pointer tilted −4° at 1.06, its place becomes a dashed accent slot, the others slide aside (FLIP, 240ms), the drop settles with a small bounce; Escape cancels; the order saves on drop (optimistic). Motion off under reduced motion. Click = the edit drawer, which also carries a Position select (the keyboard / touch route). | Reference: `menus/MenuManager.tsx` (owner pick 2026-11-06 off a design canvas) |
| **Section switch in the header** | One sidebar item, several screens: a pill switch (`segTrack`/`segButton`) in the page header's actions, after Refresh. Articles · Categories · Tags (`ArticlesTabs`), People · Roles (`UsersTabs`), and since 2026-11-10 **Programs · Menus** (`ProgramsTabs`; Menus was its own sidebar item, `/admin/menus` now forwards to `/admin/programs/menus`). Keep the subtitles of switched screens to ONE line so the switch does not jump between tabs. A tab the user's role can't open is left out (`useCan` from `shell/capabilities.tsx`); a switch left with one tab is not drawn. | `ProgramsTabs.tsx` |

### Rules of thumb

- **Every control sits directly above the thing it controls** (filters above
  the list, a period switch above its chart).
- **Use the width on wide screens:** columns and side-by-side fields
  (`FormGrid`, a side panel) rather than one stretched column.
- **No button that only pretends.** Hide it, or disable it, until it really
  works.
- **Writes to WordPress change the screen at once and roll back if the server
  refuses** (optimistic). Reference: Categories' `write()` — a small overlay over
  the loaded data, dropped once the refetch lands or rolled back with the
  reason. Never make the person wait seconds for the screen to
  react — a REST write here costs ~4s (project-context §3).
- **A card must do something.** No read-only summary cards; a number earns its
  place only if it leads somewhere or prompts an action.
- **Icon tiles only where the icon carries meaning** (`IconTile`, §5). **The
  gradient only on** the brand mark, the page header tile (`BrandTile` via
  `PageHeader`), the current menu item, and the dots on the program page's header card when the program has no background picture (a dark card with the dot grid in red -> plum, fading in from the right; new programs never have one, 2026-11-12; a full gradient fill was tried and dropped as overpowering).

### Rejected by the owner — do not bring back

Uppercase or monospace labels · coloured stripes down the edge of cards ·
sparkle marks · gradient glows or frosted-glass backgrounds · chips sprinkled
everywhere · heavy headings · keyboard-shortcut hint rows.

(Some older screens still carry a few of these — e.g. the monospace slugs on
Categories. Remove them when that screen is redesigned; do not copy them.
Users and Roles lost theirs in the 2026-11-06 redesign.)

### How a new screen gets designed

1. **One screen at a time.**
2. When the owner cannot picture it, **make a design canvas first** (the
   Artifact tool's Design type): today's screen plus **3–4 options, with one
   recommendation**.
3. **Wait for their pick** (they often adjust it), then build it with the
   primitives above, and add anything new to `ui.tsx` and this file.

---

## 10. Porting to economy and education

Both clones descend from infotainment (economy = 2026-08-10 tree, education =
copy of ECONOMY 2026-08-26), with no shared git history — **port by
re-implementing against the target**, file by file, and expect anchors not to
match. Read the target's own `ui.tsx`, `tokens.ts`, its sidebar,
`ArticlesView.tsx` and `DashboardScreen.tsx` first; if a screen there has drifted
(extra columns, extra filters), keep the target's DATA and apply this LOOK.

**Per-site differences (the only values that should change):**
- `brand.tsx` → `SITE_NAME` ("AMS Economy" / "AMS Education") and `SITE_WORD` ("Economy" / "Education").
- Anything the target's API offers that infotainment's does not (or the other
  way round) — check before porting a feature, e.g. the dashboard's fast-api
  fields (`today`, `series`) depend on the target's fast-api version.
- The target's `nav.ts` items if its menu differs.
- The island's storage keys (`ams-admin-nav`, `ams-admin-island` in
  `shell/useNav.ts` / `shell/useIslandSpot.ts`) can stay the same: each site is
  its own origin, so they never collide.

**Files changed by the restyle (infotainment, 2026-11-05):**

| step | file | what |
|---|---|---|
| 1 | `panda.config.ts` | admin colours + shadows to FB values, `pointerHover` condition, `adminPopIn` keyframe |
| 1 | `src/components/admin/tokens.ts` | new `ac` names, `BRAND_GRADIENT`, `motion`, `fade`; status colours |
| 1 | `src/components/admin/ui.tsx` | card, buttons, fields, checkbox, pill switch, chips, `IconTile`, `BrandTile`, `PageHeader`, table, empty state |
| 1 | `src/components/admin/icons.tsx` | rounded nav icons + `shield`, `user`, `trendingUp`, `barChart` |
| 1 | `src/components/admin/nav.ts` (NEW) | the menu, shared by sidebar and header |
| 1 | `src/components/admin/Dropdown.tsx` | pill trigger, rounder menu with check, FB search field, accent `PrimaryButton` |
| 1 | `src/components/admin/RefreshButton.tsx` | gray pill |
| 1 | `src/components/admin/ThemeControl.tsx` | Light / Dark / **System** |
| 1 | `src/app/layout.tsx` | pre-paint script: System = OS setting, "auto" read as system |
| 1 | `src/components/layout/ThemeToggle.tsx` | public toggle: light → dark → system, `useSyncExternalStore` |
| 1 | `src/components/icons.tsx` | `MonitorIcon` for the public toggle |
| 1 | `src/components/admin/users/RolesScreen.tsx` (moved 2026-11-06), `programs/ProgramsView.tsx` | spacing the card look needed |
| 2 | ~~`src/components/admin/AdminSidebar.tsx`~~, ~~`AdminMain.tsx`~~ | step 2's sidebar card and content column — both REPLACED by the island (step 6) and deleted |
| 2 | `src/app/admin/layout.tsx` | antialiased text; renders `AdminShell` (step 6) |
| 2 | `src/components/admin/brand.tsx` | AMS PNG mark, `SITE_NAME` |
| 2 | `public/ams-logo.png` (NEW) | copied from the FB tool (`/ams-logo.svg` stays as the favicon) |
| 2, 6 | `src/components/admin/AccountMenu.tsx` | round avatar, name/role; step 6: menu in a portal, `slim` mode |
| 2 | `src/components/admin/LoginForm.tsx` | larger lockup |
| 3 | `src/components/admin/Popover.tsx` (NEW) | the shared popover shell |
| 3 | `src/components/admin/FilterMenu.tsx` (NEW) | `FilterMenu`, `DateFilter` |
| 3 | `src/components/admin/DateRangePopover.tsx` | `RangeFields`, panel on `Popover`, Custom as a pill |
| 3 | `src/components/admin/articles/ArticlesView.tsx` | header, capsule toolbar, two-line rows, footer |
| 3 | `src/components/admin/articles/ArticlesTabs.tsx` | section switch as header pills; `cardToolbarClass` |
| 3 | `src/components/admin/articles/CategoryManager.tsx`, `TagManager.tsx` | switch in the header, toolbar row in the card |
| 3 | `src/lib/admin/site-time.ts` | `formatSiteDay`, `siteDaysAgo`, `siteRelativeDay` |
| 4 | `src/components/admin/charts.tsx` | `TrendPanel` rebuilt, `ShareRule`, `Delta` chip |
| 4 | `src/components/admin/DashboardScreen.tsx` | header, strip, bento, Needs you, ranked cards |
| 5 | `docs/admin-design-system.md` | this file |
| 6 | `src/components/admin/shell/AdminShell.tsx` (NEW) | the frame: island + page, `--nav-space`, editor bleed |
| 6 | `src/components/admin/shell/Island.tsx` (NEW) | the island menu |
| 6 | `src/components/admin/shell/useNav.ts` (NEW) | mode + stores |
| 6 | `src/components/admin/shell/useIslandSpot.ts` (NEW) | spots, drag, throw, glide |
| 6 | `src/components/admin/shell/islandStyles.ts` (NEW) | island styles |
| 6 | `src/components/admin/shell/SlimTip.tsx` (NEW) | slim tooltip |
| 6 | `src/components/admin/ThemeControl.tsx` | `vertical` icon switch for slim |
| 6 | `src/components/admin/icons.tsx` | `pinSide`, `floatOut`, `narrow`, `widen` |
| 6 | `src/components/admin/tokens.ts` | `motion.drawer/panel/panelExit`; runtime-only warning |
| 6 | `panda.config.ts` | `easings.admin*` / `durations.admin*` tokens |
| 6 | `ui.tsx`, `Dropdown.tsx`, `FilterMenu.tsx`, `Popover.tsx`, `RefreshButton.tsx` | motion rewritten as `token(...)` — the step 1–4 values had never reached the CSS |
| 6 | `src/lib/auth/session.ts` | comment only (points at the shell) |
| 7 | `src/components/admin/articles/CategoryManager.tsx` | Categories redesigned: group headings per top-level category, 320px side panel (new / picked category: stories link, rename, move, add sub, delete), optimistic writes, counts link to Articles |
| 7 | `src/components/admin/ui.tsx` | `GroupHeading`; `Input` passes a `ref` |
| 7 | `src/components/admin/articles/TagManager.tsx`, `TagsScreen.tsx` | Tags redesigned: search + order switch (Most used / A–Z / Least used) above a two-column list of 40, 320px side panel (new / picked tag: stories, rename, delete), optimistic writes |
| 7 | `src/lib/admin/tags.ts`, `src/app/api/admin/tags/route.ts`, `src/lib/admin/queries.ts`, `src/lib/admin/constants.ts` | tag `sort` (A–Z and Least used go straight to WP REST — fast.php only knows most-used and would ignore the sort), page size 40, `TagSort` / `TAG_SORTS` (client-safe) |
| 7 | `src/lib/admin/screen-actions.ts` | `renameTag` (new); duplicate-name guards on `renameTag`, `renameCategory`, `setCategoryParent` (WordPress does not refuse them — project-context §2) |
| 7 | `src/lib/admin/categories.ts` | "uncategories" pinned last among its siblings (by slug) |
| 8 | `src/components/admin/media/MediaView.tsx` | Media redesigned: capsule (type switch + search) with Upload at the right, ~160px tiles, 320px side panel (upload area + queue at rest; picked file: preview, Open original, Copy address, details, alt text that saves on its own, Delete), drag-and-drop of several files anywhere on the screen (one after another through /api/admin/upload), optimistic delete. The old full-screen details dialog is gone; images open in a full-screen VIEWER instead (click the panel's preview or its corner button: original file on a dark ground, closes on × / Escape / a click on the ground; a portal that re-declares the admin font) |
| 8 | `src/components/admin/ui.tsx` | `SavedPill` |
| 8 | `src/components/admin/icons.tsx` | `maximize` |
| 9 | `src/components/admin/programs/ProgramsView.tsx` | Programs list = "streaming shelf": NO capsule (with only two tools in it, it read as a box around the search box — owner, 2026-11-05): search at the left on the gray ground, Shelf/List + New program at the right; cards in the posters' own portrait shape (`aspect-ratio: 346/600` — all 21 posters measured at 0.58), title on a dark fade at the foot, grouped "On the site" / "Drafts" with `GroupHeading`, hover quick link View |
| 9 | `src/lib/admin/programs.ts`, `src/app/api/admin/programs/route.ts` | `publicPath` per published program from the (cached) routing registry, for the View link |
| 10 | `src/components/admin/programs/ProgramTopBar.tsx` | program editor header = a `PageHeader` (breadcrumb back to Programs, status chip + "Program #id" + save message, View / Publish·Unpublish / Save) and the Details · Episodes pill switch below it — replaced the full-width white bar and underlined tabs |
| 10 | `src/components/admin/programs/ProgramDetailsForm.tsx` (removed 2026-11-12 with the New program page) | two columns: "About this program" card (`FormCard`/`Field`/`Input`/`Textarea`, release date as a date picker) + a 320px Artwork panel (poster tile in the posters' own 0.58 shape, 16:9 backdrop tile, "Move to trash…" at the foot); `extra` slot for the create flow |
| 10 | `src/components/admin/programs/ProgramTrash.tsx` (NEW) | the trash flow, moved out of the old top bar into the side panel |
| 10 | `src/components/admin/programs/NewProgramView.tsx` (removed 2026-11-12: New program is a dialog; `/admin/programs/new` forwards to the list), `src/app/admin/programs/[id]/layout.tsx`, `[id]/loading.tsx` | New program on the same layout (slug card in the left column); the [id] frame no longer pads itself |
| 10 | `src/components/admin/shell/AdminShell.tsx` | `isEditor()` = the article editor only; program pages get the normal page padding |
| 11 | `src/components/admin/programs/EpisodesList.tsx` | Episodes tab: seasons as `GroupHeading`s (newest open, older fold), rows with a 16:9 thumbnail + "S2:E14 · duration · date", a 320px side panel (New episode at rest / Edit episode with Save + Move to trash; scrolls inside itself when taller than the window; edit stays locked until the full episode has loaded), `SavedPill` for "Episode … published/updated/moved to the trash", the create-collection card on `EmptyState` + `ConfirmDialog`. Replaced the accordion card and the pop-up dialog |
| 12 | `src/app/admin/programs/(program)/[id]/…`, `programs/ProgramHero.tsx` (NEW), `ProgramEditDrawer.tsx` (NEW), `ProgramSkeleton.tsx` (NEW), `src/components/admin/Drawer.tsx` (NEW), `ProgramEditContext.tsx`, `EpisodesList.tsx`, `program-actions.ts` (`loadProgramBackdropAction`), `panda.config.ts` (`adminSlideIn`) | **The program page, streaming style** (owner's ask 2026-11-05: "like Netflix / HBO, but still an admin dashboard"). ONE page instead of Details · Episodes tabs (`/<id>/episodes` now redirects): a dark header card (backdrop — loaded after first paint, blurred poster when none — darkened from the left; poster; status · Program #id; title; release date + schedule; description in 3 lines + More; Edit details / View on site / Publish·Unpublish), then **Episodes** under it (count, search, New episode; a season switch when there is more than one; rows: episode number, 16:9 thumbnail, title, label · duration · date, Edit/Trash on hover; 40 rows then Show more). **Compacted 2026-11-10** (owner's pick "B" from a mockup): the header is about half height (84px poster, 22px title, 2-line description, small 30px buttons, no 360px minimum) and the episodes are a **card grid** on the gray ground: ~200px cards (`auto-fill, minmax(200px, 1fr)`, 140px on a phone = 2 a row), 16:9 thumbnail with `E<n>` top-left and the duration bottom-right, title in 2 lines, label · date, Edit/Trash as dark round buttons on the thumbnail on hover. All edits happen in the drawer (program details + artwork + Move to trash; New / Edit episode — an episode publish can be left running with the drawer closed). The `(program)` route group exists only for its `loading.tsx`: a skeleton ABOVE the [id] layout, so a click on a poster changes the screen at once instead of waiting for WordPress. Replaced ProgramTopBar and the edit half of ProgramDetailsForm (now the New program form only) |

**Order that worked:** tokens + primitives + theme (whole tool takes the colours)
→ the island shell → Articles → Dashboard → docs. (Infotainment did the
sidebar card first and the island after; on the clones go straight to the
island.) Verify each with
`npx tsc --noEmit`, `npx eslint`, `npm run build`, and a look in a browser in
light, dark and System.

**Traps met on the way:**
- Editor routes must stay padding-free (sticky bars) — `AdminShell.isEditor()`.
- **Motion in css() must be `token(...)` text** (§4): template literals built
  from imported constants are dropped silently. Check the built CSS
  (`.next/static/chunks/*.css`) for `cubic-bezier(.32, .72, 0, 1)` after a build.
- The repo's React lint forbids setState in an effect: the FB / e-menu ports
  read saved values in an effect behind an eslint-disable; here they are
  `useSyncExternalStore` stores (`useNav.ts`), and "close on navigation" is
  derived (`openFor === pathname`) rather than an effect.
- Focusing the closed island's button right after closing does nothing (it is
  still hidden): refocus on the next frame.
- Testing: the Next.js dev "N" badge sits bottom-left and swallows clicks there
  — test the bottom-left spot on a production build (`next start`). Take
  full-page screenshots, not element ones, or portaled menus are missed. When
  driving Chrome via CDP, send Escape as `rawKeyDown` with key codes, and
  remember synthetic moves report `movementX = 0`.
- Two stacked cards with no gap (Programs' toolbar + list) need 16px between
  them now that cards have radius and shadow.
- A Panda key duplicated with a trailing space (to fake a second media block)
  works but is a trap; merge the media rules instead.
- `WebkitFontSmoothing` is not a Panda property; use `fontSmoothing`.
- After deleting a route, `tsc` can fail on stale `.next/types` until the next
  build regenerates them.
