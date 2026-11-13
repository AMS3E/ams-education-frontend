import { defineConfig } from "@pandacss/dev";

export default defineConfig({
  // Panda's baseline CSS reset.
  preflight: true,

  // Where to look for style usage (css(), patterns, recipes, jsx).
  include: ["./src/**/*.{js,jsx,ts,tsx}"],
  exclude: [],

  // Enables the styled() JSX factory + prop typings.
  jsxFramework: "react",

  // Our dark mode is driven by a `data-theme` attribute on <html> (set by
  // ThemeToggle), so point Panda's `_dark` condition at that selector instead
  // of the default `.dark &`.
  conditions: {
    extend: {
      dark: '[data-theme="dark"] &',
      light: '[data-theme="light"] &',
      // ADMIN: hover styles only where hovering is real. Touch devices fire
      // :hover on tap and leave it stuck. Taken from the AMS Facebook Tool,
      // which overrides `hover` itself; here it is a NEW name so the public
      // site's `_hover` is untouched. Use `_pointerHover` in admin code.
      pointerHover: ["@media (hover: hover) and (pointer: fine)", "&:is(:hover, [data-hover])"],
    },
  },

  theme: {
    extend: {
      // Sweeps the `sheen` band of CoverImage's placeholder gradient across the
      // tile, left to right. Paired with `backgroundSize: 200% 100%`, so 100% ->
      // 0% moves the highlight the full width of the element exactly once.
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "100% 0" },
          "100%": { backgroundPosition: "0% 0" },
        },
        // The sign-in credit's department modal: backdrop fades, the panel
        // settles in from slightly below, and each tier of the org chart rises
        // into place on a stagger (DepartmentCredit.tsx). All three are gated
        // behind `_motionReduce` at the call sites.
        adminFadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        adminZoomIn: {
          from: { opacity: 0, transform: "scale(0.96) translateY(10px)" },
          to: { opacity: 1, transform: "none" },
        },
        // Menus and popovers open with a short scale-and-fade (FB popIn).
        adminPopIn: {
          from: { opacity: 0, transform: "scale(0.96)" },
          to: { opacity: 1, transform: "none" },
        },
        adminRise: {
          from: { opacity: 0, transform: "translateY(16px)" },
          to: { opacity: 1, transform: "none" },
        },
        // A new admin page's content settles in under its header (AdminShell
        // `page`, 2026-11-10): a short fade with a slight rise.
        adminPageIn: {
          from: { opacity: 0, transform: "translateY(6px)" },
          to: { opacity: 1, transform: "none" },
        },
        // The dashboard date's time-of-day icon (TimeOfDayIcon.tsx,
        // 2026-11-11): the sun's rays turn very slowly, the moon's two stars
        // twinkle. Both behind `_motionSafe` at the call site. adminSpin also
        // drives ui.tsx `Spinner` and the busy icons.
        adminSpin: { to: { transform: "rotate(360deg)" } },
        adminTwinkle: { "50%": { opacity: 0.2 } },
        // The edit drawer slides in from the right edge (Drawer.tsx).
        adminSlideIn: {
          from: { opacity: 0, transform: "translateX(32px)" },
          to: { opacity: 1, transform: "none" },
        },
      },

      tokens: {
        // ADMIN motion (2026-11-05), the AMS Facebook Tool's values. They are
        // TOKENS, not just constants in tokens.ts, because Panda reads styles at
        // build time: a css() value pieced together from an imported constant
        // (`${motion.out}`) is silently dropped. Write them in css() as
        // "token(durations.adminFast)" / "token(easings.adminOut)".
        easings: {
          adminOut: { value: "cubic-bezier(0.23, 1, 0.32, 1)" },
          // iOS-like sheet curve (from Ionic): most of the travel up front.
          adminDrawer: { value: "cubic-bezier(0.32, 0.72, 0, 1)" },
        },
        durations: {
          adminPress: { value: "140ms" },
          adminFast: { value: "150ms" },
          adminBase: { value: "200ms" },
          adminPanel: { value: "380ms" },
          adminPanelExit: { value: "260ms" },
        },
        colors: {
          // Fixed brand colors used across the site.
          brand: {
            blue: { value: "#1a5fd0" },
            orange: { value: "#e0533e" },
            pink: { value: "#e0264f" },
            green: { value: "#0f9d58" },
            red: { value: "#dd1111" },
          },
        },
      },
      semanticTokens: {
        // Elevation. Dark mode does not just reuse the light shadows — on a
        // near-black canvas a 5%-black shadow is invisible, so depth there comes
        // from a deeper, wider shadow plus the lighter surface step.
        shadows: {
          // Admin elevation — the AMS Facebook Tool's shadows, verbatim. In
          // dark a shadow cannot show on near-black, so depth there is a faint
          // light ring instead.
          //
          // `adminSm` / `adminMd` are the OLD names (25 call sites read them
          // through ac.shadowSm / ac.shadowMd) and now carry FB `card` / `pop`.
          adminSm: {
            value: {
              base: "0 2px 4px rgba(0,0,0,0.03), 0 1px 2px rgba(0,0,0,0.05), 0 0 1px rgba(0,0,0,0.06)",
              _dark: "0 0 0 1px rgba(255,255,255,0.04)",
            },
          },
          adminMd: {
            value: {
              base: "0 0 0 1px rgba(0,0,0,0.05), 0 12px 32px rgba(0,0,0,0.12)",
              _dark: "0 0 0 1px rgba(255,255,255,0.08), 0 12px 32px rgba(0,0,0,0.5)",
            },
          },
          adminCardHover: {
            value: {
              base: "0 8px 20px rgba(0,0,0,0.06), 0 2px 4px rgba(0,0,0,0.04), 0 0 1px rgba(0,0,0,0.06)",
              _dark: "0 0 0 1px rgba(255,255,255,0.08)",
            },
          },
          adminThumb: {
            value: {
              base: "0 1px 3px rgba(0,0,0,0.08), 0 0 1px rgba(0,0,0,0.1)",
              _dark: "0 0 0 rgba(0,0,0,0)",
            },
          },
          // White fields float on a white card, so they carry a faint ring.
          adminField: {
            value: {
              base: "0 0 0 1px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)",
              _dark: "0 0 0 1px rgba(255,255,255,0.08)",
            },
          },
          // The gradient tile's glow (FB featureTile). A BOX-SHADOW since
          // 2026-11-10: it was a `filter: drop-shadow(...)`, and a filtered
          // element is painted as a flat bitmap, which lost the anti-aliasing
          // on the tile's rounded corners (the owner saw a jagged edge). The
          // negative spread keeps the glow tucked under the tile, as the
          // drop-shadow looked.
          adminTile: {
            value: { base: "0 8px 14px -4px rgba(88,23,77,0.34)", _dark: "none" },
          },
        },
        colors: {
          // Theme-aware tokens (light default / dark override). These generate
          // CSS variables that flip based on the `data-theme` attribute.
          page: {
            bg: { value: { base: "#ffffff", _dark: "#0e0e12" } },
          },
          text: { value: { base: "#1a1a22", _dark: "#ececed" } },
          muted: { value: { base: "#8a8a93", _dark: "#8b8c95" } },
          hero: {
            bg: { value: { base: "#eef0f3", _dark: "#1a1b22" } },
            sub: { value: { base: "#555555", _dark: "#b8b9c0" } },
          },
          divider: { value: { base: "#e6e7ea", _dark: "rgba(255,255,255,0.1)" } },

          // Image placeholder surface (see CoverImage). `base` is the resting
          // color — also the whole of the empty/broken state — and `sheen` is the
          // brighter band the shimmer sweeps across while an image loads.
          //
          // Sections painted dark in *both* themes (PosterBand, PopularProgramsBand,
          // VideoFeatureStrip) carry their own `data-theme="dark"`, which is what
          // makes these resolve to the dark values there even in light mode.
          skeleton: {
            base: { value: { base: "#e9eaee", _dark: "#20212a" } },
            sheen: { value: { base: "#f4f5f7", _dark: "#2c2d38" } },
          },

          // Floating controls that sit ON another surface (carousel arrows), so
          // they can't inherit `page.bg` — inside a dark band that would make
          // them invisible. They stay one step lighter than whatever is behind.
          control: {
            bg: { value: { base: "#ffffff", _dark: "#20212a" } },
            fg: { value: { base: "#15161d", _dark: "#ececed" } },
          },

          // The program page's cinematic hero band, read top-to-bottom as a
          // radial gradient. Dark values are the design's; light values fade the
          // same shape into the page so the title still reads.
          programHero: {
            from: { value: { base: "#f2f3f6", _dark: "#2a2d33" } },
            mid: { value: { base: "#e9ebef", _dark: "#14161a" } },
            to: { value: { base: "#ffffff", _dark: "#0a0a0a" } },
          },

          /* ================================================================
           * ADMIN — the dashboard tool's palette (2026-11-05 restyle).
           * ----------------------------------------------------------------
           * The values come from the AMS Facebook Tool
           * (ams-ai/ams-facebook-tool/panda.config.ts), which the owner picked
           * as the look for this admin: a light gray ground, white cards that
           * float on it by shadow alone, one blue for actions. Where that tool
           * has a token, the value here is ITS value — see
           * docs/admin-design-system.md §2 for the mapping table.
           *
           * The NAMES stay the old `admin.*` ones on purpose: ~750 call sites
           * read them through `ac.*` (src/components/admin/tokens.ts), so
           * changing values here restyles every screen at once.
           *
           * Kept in Panda semantic tokens for dark mode: `ac` is consumed
           * through inline `style` in dozens of places, and an inline literal
           * hex cannot respond to a theme. A CSS variable can.
           * ================================================================ */
          admin: {
            // Ground and cards. In dark the ground is near-black and the card
            // a step lighter, so cards still float without borders.
            canvas: { value: { base: "#f4f4f5", _dark: "#0b0b0c" } }, // FB ground
            surface: { value: { base: "#ffffff", _dark: "#18181b" } }, // FB surface
            // See-through gray fills (FB fill / fillHover): the same control
            // reads right on the gray ground AND on a white card.
            fill: { value: { base: "rgba(24,24,27,0.06)", _dark: "rgba(255,255,255,0.08)" } },
            fillHover: { value: { base: "rgba(24,24,27,0.1)", _dark: "rgba(255,255,255,0.13)" } },
            surfaceHover: { value: { base: "rgba(24,24,27,0.06)", _dark: "rgba(255,255,255,0.08)" } }, // = fill
            // Recessed: input fills, table bands. Solid (not see-through) so a
            // field never shows what scrolls under it. FB surface2 / ground.
            surfaceSunken: { value: { base: "#f4f4f5", _dark: "#0b0b0c" } },
            surface3: { value: { base: "#e4e4e7", _dark: "#34343a" } }, // FB surface3: bar tracks
            // The selected pill in a switch: white on gray, a raised gray in dark.
            thumb: { value: { base: "#ffffff", _dark: "#3a3a40" } },
            rowLine: { value: { base: "#ececee", _dark: "#27272a" } }, // FB line
            border: { value: { base: "#e4e4e7", _dark: "#3f3f46" } }, // FB lineStrong
            // Not in the FB tool: one step darker on the same zinc ramp, for
            // hovered field edges and the empty checkbox ring.
            borderStrong: { value: { base: "#d4d4d8", _dark: "#52525b" } },

            // Ink (FB ink / ink2 / ink3). `faint` has no FB twin and keeps its
            // measured value: it carries chart axis labels, so it must clear 3:1.
            //
            // DARKER GREYS (owner's pick "C", 2026-11-12, "the text is hard to
            // read"): sub/muted/faint moved one step toward `text`. On white:
            // sub 10:1, muted 6.6:1, faint 5.1:1 (were 7.7 / 4.8 / 3.5). In
            // dark the same idea, lifted. Placeholders take `faint` so they
            // never read like typed text.
            text: { value: { base: "#18181b", _dark: "#fafafa" } },
            sub: { value: { base: "#3f3f46", _dark: "#c4c4cb" } },
            muted: { value: { base: "#5c5c66", _dark: "#a9a9b1" } },
            faint: { value: { base: "#6e6e78", _dark: "#92929a" } },

            // TEAL (owner, 2026-11-10, after trying the FB tool's blue, the
            // logo's berry, which read as red = "error", and the logo's plum
            // #7A2E73 for an hour). Friendly and positive; red's opposite on
            // the colour wheel, so it sits beside the warm logo without
            // clashing. Light: the fill doubles as the text step (white on it
            // 5.5:1; as text on white 5.5:1, on its tint 4.8:1). Dark: a fill
            // one step deeper than the chart's teal so white still reads
            // (5.1:1), a bright aqua text step for links (12:1 on near-black).
            // `danger` stays red, so destructive actions stand apart.
            accent: { value: { base: "#0F766E", _dark: "#0E7C74" } },
            accentHover: { value: { base: "#0B5F58", _dark: "#0F8A80" } },
            accentFg: { value: { base: "#ffffff", _dark: "#ffffff" } },
            accentText: { value: { base: "#0F766E", _dark: "#5EEAD4" } },
            accentTint: { value: { base: "#e6f4f2", _dark: "#0f2e2b" } }, // FB accentSoft

            // Status (FB allow / review / hide). Colour informs; it is never
            // the only channel — every use ships with a label.
            good: { value: { base: "#15803d", _dark: "#4ade80" } },
            goodTint: { value: { base: "#e3f6e8", _dark: "#10291a" } },
            warn: { value: { base: "#a15c00", _dark: "#f5b84f" } },
            warnTint: { value: { base: "#fef3dc", _dark: "#2f2310" } },
            // FB hide is #e5484d; as TEXT that is ~3.9:1, so text takes the
            // deeper #d0343a the Articles canvas uses for "Trash".
            danger: { value: { base: "#d0343a", _dark: "#ff7b7f" } },
            dangerTint: { value: { base: "#fdeaea", _dark: "#3a1718" } },
            // Destructive BUTTON fill with white on it. The dark `danger` above
            // is a text step and far too light to carry white.
            dangerFill: { value: { base: "#d0343a", _dark: "#c4362e" } },
            neutralTint: { value: { base: "rgba(24,24,27,0.06)", _dark: "rgba(255,255,255,0.08)" } }, // = fill

            // Data (2026-11-10): ONE TEAL for the whole chart, the accent's
            // family. Views = the teal line with a soft wash; articles = teal
            // bars (owner, 2026-11-10: after a soft blue that sat too close
            // to the teal). The two never share a plot, the legend tells them
            // apart by SHAPE (a dot for views, a square for articles), each
            // row is labelled, and the tooltip names both, so colour is not
            // what identifies them. barHover = the hovered day's bar.
            data: { value: { base: "#0D9488", _dark: "#2DD4BF" } },
            dataSoft: { value: { base: "rgba(13,148,136,0.10)", _dark: "rgba(45,212,191,0.13)" } },
            bar: { value: { base: "#0D9488", _dark: "#2DD4BF" } },
            barHover: { value: { base: "#0B7468", _dark: "#6FE3D2" } },
            // The soft teal the articles band fades into, under the bars (the
            // band starts in `dataSoft` at the views baseline).
            barSoft: { value: { base: "rgba(13,148,136,0.16)", _dark: "rgba(45,212,191,0.18)" } },
            // Unused today; kept as the next categorical slots. cat2 left blue
            // when blue became slot 1 — FB teal now.
            cat2: { value: { base: "#0d9488", _dark: "#2dd4bf" } },
            cat3: { value: { base: "#D97706", _dark: "#D97706" } },
            cat4: { value: { base: "#A21CAF", _dark: "#AE2ABE" } },

            // The sidebar / sign-in logo's AMS letters (brand.tsx BrandMark):
            // the logo's red -> plum, lifted in dark so they read on near-black.
            markFrom: { value: { base: "#1689D1", _dark: "#4FC3F7" } },
            markTo: { value: { base: "#1A36AE", _dark: "#8C9BF5" } },

            // Dark in both themes (FB toast): chart endpoint labels, toasts.
            toast: { value: { base: "#18181b", _dark: "#2a2a2e" } },
            toastInk: { value: { base: "#ffffff", _dark: "#fafafa" } },

            // Focus rings wear the accent (FB's rule), in its text step.
            focus: { value: { base: "#0F766E", _dark: "#5EEAD4" } },
            overlay: { value: { base: "rgba(9,9,11,0.32)", _dark: "rgba(0,0,0,0.6)" } }, // FB dialog backdrop
            skeletonBase: { value: { base: "#ececee", _dark: "#27272a" } },
            skeletonSheen: { value: { base: "#f4f4f5", _dark: "#232327" } },
          },
        },
      },
    },
  },

  utilities: {
    extend: {
      // ADMIN TEXT SIZE (owner, 2026-11-12): every px font size is written as
      // `calc(Npx * var(--admin-text, 1))`, so ONE variable sizes all text.
      // src/app/admin/admin-text.css sets it to 1.125 while the admin is on
      // screen. Nothing else sets it, so everywhere else (the public site
      // included) it falls back to 1 and sizes are exactly as written. Only plain px values: em/rem/%
      // are already relative and would compound.
      fontSize: {
        transform(value: string) {
          if (/^\d+(\.\d+)?px$/.test(String(value))) {
            return { fontSize: `calc(${value} * var(--admin-text, 1))` };
          }
          return { fontSize: value };
        },
      },
    },
  },

  // Emit under src/ so it resolves through the existing `@/*` path alias.
  outdir: "src/styled-system",
});
