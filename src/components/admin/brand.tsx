import { css, cx } from "@/styled-system/css";
import { ac, BRAND_GRADIENT } from "./tokens";

// The admin shell's brand lockup, in one place. The sidebar and the sign-in card
// both draw it, so there is one component and no chance of the two drifting.
//
// PORTING: the economy and education clones change SITE_NAME and SITE_WORD.
// The AMS letters (and the logo picture) are the same on all three sites.

/** The site's full name, for tab titles and anything that names the site. */
export const SITE_NAME = "AMS Education";

/** The wordmark beside the AMS letters in the lockup. PORTING: the clones
 *  change this and SITE_NAME ("Economy" / "AMS Economy", …). */
export const SITE_WORD = "Education";

/** The AMS Education mark as a picture: white serif "AMS" on a light ->
 *  deep blue square, the same art as the favicon (src/app/icon.png). Kept for
 *  the places a picture fits better than letters: the floating menu button
 *  and the slim sidebar, where the lockup has no room. The SVG is 837×779,
 *  not square, so every <img> that draws it uses object-fit: cover. */
export const BRAND_MARK = "/ams-logo.png";

/** The serif "AMS" letters from /ams-logo.svg, on their own (no red box): the
 *  three letter paths copied out of the logo file, viewBox fitted to them with
 *  2 units of air (698 × 268, so the mark is ~2.6× as wide as it is tall). Used as a MASK,
 *  so the letters can take a CSS gradient that follows the theme. */
const AMS_LETTERS =
  "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%2257 256 698 268%22%3E%3Cpath d=%22M176.439 461.344H227.509C227.919 461.344 228.266 461.607 228.424 462.002L250.441 520.583C250.599 520.978 250.946 521.241 251.356 521.241C256.813 521.208 294.003 521.077 297.694 521.077C298.734 521.077 299.271 520.254 299.271 518.577C299.271 516.932 298.734 516.077 297.694 516.077C292.047 516.077 286.748 512.426 281.827 505.091C276.906 497.756 270.787 484.138 263.437 464.238L186.218 258.824C186.06 258.43 185.713 258.167 185.303 258.167H153.728C153.034 258.167 152.561 258.857 152.813 259.515L160.699 280.566C160.794 280.797 160.794 281.027 160.699 281.257C138.555 346.351 89.7889 489.401 86.9815 495.256C83.1962 503.15 79.3164 508.61 75.3418 511.636C71.3673 514.695 66.4465 516.209 60.5794 516.209C59.5384 516.209 59.0022 517.031 59.0022 518.708C59.0022 520.353 59.5384 521.208 60.5794 521.208C62.472 521.208 84.0795 521.077 88.2117 521.044C88.6217 521.044 89.0003 520.781 89.1265 520.386L164.926 296.914C165.241 296.026 166.44 296.026 166.756 296.881L222.777 446.575C223.03 447.233 222.556 447.924 221.862 447.924C221.862 447.924 173.758 448.055 171.456 448.022L176.439 461.344Z%22/%3E%3Cpath d=%22M744.515 418.713C738.868 409.602 732.023 401.905 723.917 395.655C721.393 393.715 718.617 391.675 715.526 389.472C708.681 384.636 700.417 379.209 690.764 373.19C677.863 365.295 667.611 358.487 660.072 352.763C652.502 347.04 646.193 340.297 641.114 332.567C636.036 324.805 633.481 315.891 633.481 305.826C633.481 293.59 637.108 283.919 644.395 276.847C651.682 269.776 661.492 266.223 673.857 266.223C692.247 266.223 706.063 272.966 715.242 286.419C724.453 299.905 731.771 314.937 737.291 331.515C737.544 332.337 738.458 332.6 739.972 332.337C741.487 332.074 742.244 331.515 742.244 330.693L741.013 275.17C741.013 271.65 738.963 269.052 734.831 267.407C728.522 264.677 720.699 262.44 711.362 260.664C702.025 258.888 692.688 258 683.351 258C669.346 258 655.972 260.401 643.196 265.138C630.421 269.907 620.075 277.176 612.094 286.978C604.114 296.78 600.139 308.753 600.139 322.897C600.139 334.344 602.757 344.343 607.962 352.895C613.167 361.48 619.507 368.683 626.92 374.538C632.314 378.814 639.253 383.748 647.739 389.406C650.893 391.511 654.237 393.682 657.833 395.984C671.27 404.701 681.932 412.036 689.755 418.022C697.578 424.009 704.17 431.508 709.533 440.488C714.895 449.468 717.576 459.96 717.576 471.933C717.576 486.899 713.602 497.589 705.621 503.97C701.079 507.622 695.874 510.187 690.07 511.766C686.695 512.457 683.131 512.851 679.251 512.851C660.861 512.851 649.978 506.207 637.865 492.787C626.857 480.617 610.612 450.783 605.123 434.304C604.839 433.482 603.956 433.219 602.442 433.482C600.928 433.745 600.171 434.304 600.171 435.093L601.401 490.254C601.401 493.774 629.475 521.009 669.788 520.943C683.793 520.91 697.168 518.575 709.943 513.838C723.254 507.72 734.799 498.708 742.086 487.82C749.341 476.933 753 464.565 753 450.685C752.968 438.514 750.161 427.824 744.515 418.713Z%22/%3E%3Cpath d=%22M556.444 516.073C545.877 516.073 542.596 514.494 540.483 513.475C538.338 512.455 533.985 509.922 532.187 505.975C530.357 502.028 530.83 495.746 530.547 487.029L530.2 291.812C529.916 280.595 530.862 271.649 536.824 267.603C542.785 263.524 547.359 263.064 556.444 263.064C557.296 263.064 557.706 262.209 557.706 260.531C557.706 258.854 557.296 258.196 556.444 258.196C550.324 258.196 507.015 258.196 505.627 258.196C500.359 258.196 496.195 261.518 493.104 268.524L441.436 419.172V419.139L381.219 258.821C380.872 258.59 380.651 258.426 380.304 258.196H348.729C348.665 258.196 348.665 258.261 348.602 258.261C340.022 258.261 329.424 258.261 325.986 258.261C325.134 258.261 324.724 258.886 324.724 260.597C324.724 262.307 325.134 263.13 325.986 263.13C335.07 263.13 339.644 263.623 345.606 267.669C350.432 270.958 351.946 277.471 352.23 285.727V304.377L352.135 358.781L352.23 357.63V475.254C351.946 489.858 352.924 500.318 347.782 506.633C342.641 512.948 334.218 516.106 322.579 516.106C322.011 516.106 321.759 516.961 321.759 518.639C321.759 520.316 322.043 521.172 322.579 521.172C329.802 521.172 363.239 521.172 363.239 521.172V300.792L417.967 447.295C418.125 447.69 418.472 447.92 418.882 447.953H422.604H441.246C441.656 447.953 442.035 447.69 442.161 447.295L446.861 433.579L446.829 433.513L498.53 282.898V521.139C498.53 521.139 547.801 521.139 556.444 521.139C557.296 521.139 557.706 520.284 557.706 518.606C557.706 516.896 557.296 516.073 556.444 516.073Z%22/%3E%3C/svg%3E";
const AMS_RATIO = 698 / 268;

/** The plum dot grid in a card's top-right corner, fading out toward the
 *  middle (owner's pick "C" for the sign-in card, 2026-11-11; the sidebar head
 *  since 2026-11-12, replacing its tinted box). Decoration only: absolute,
 *  never clickable. The caller sets where and how big (top / right / width /
 *  height) and puts it first, under the content. */
export const cornerDotsClass = css({
  position: "absolute",
  pointerEvents: "none",
  backgroundImage: "radial-gradient(rgba(26, 54, 174, 0.22) 1.4px, transparent 1.6px)",
  backgroundSize: "14px 14px",
  maskImage: "radial-gradient(ellipse at top right, #000 10%, transparent 72%)",
  WebkitMaskImage: "radial-gradient(ellipse at top right, #000 10%, transparent 72%)",
  _dark: { backgroundImage: "radial-gradient(rgba(123, 140, 240, 0.28) 1.4px, transparent 1.6px)" },
});

/** The AMS letters in the logo's red → plum (a lighter pair in dark mode, see
 *  admin.markFrom / markTo). `height` in px; the width follows the letters. */
export function BrandMark({
  height = 20,
  className,
  fill = "linear-gradient(90deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to))",
}: {
  height?: number;
  className?: string;
  /** What shows through the letters (any CSS background). White for the
   *  sidebar's boxed AMS. */
  fill?: string;
}) {
  const mask = `url("${AMS_LETTERS}") center / contain no-repeat`;
  return (
    <span
      aria-hidden
      className={cx(css({ display: "block", flex: "none" }), className)}
      style={{
        width: Math.round(height * AMS_RATIO),
        height,
        background: fill,
        mask,
        WebkitMask: mask,
      }}
    />
  );
}

/** The sidebar / sign-in lockup (owner, 2026-11-10, "like Falcon / Phoenix"):
 *  the gradient AMS letters, no box, then the wordmark set as live text (so it
 *  recolours per theme). Pass `size="lg"` for the sign-in card.
 *
 *  `stacked` = the SIDEBAR's lockup ("D", owner's pick off a preview,
 *  2026-11-10): AMS on top (26px tall), the wordmark under it at 25px, both
 *  in the logo's red -> plum. AMS started at the word's capital height (18px)
 *  and was raised because its thin serif strokes looked weaker than the bold
 *  word. 2026-11-11: AMS and the word moved onto ONE line, AMS in white on
 *  a red -> plum box as tall as the word, caption still underneath. The
 *  sign-in card keeps its own side-by-side form. */
export function BrandLockup({
  className,
  size = "md",
  stacked = false,
  caption,
}: {
  className?: string;
  size?: "md" | "lg";
  stacked?: boolean;
  /** A small gray uppercase line under the stacked lockup (the sidebar's
   *  "Admin dashboard", owner's pick "E" off a preview, 2026-11-11). */
  caption?: string;
}) {
  const lg = size === "lg";
  if (stacked) {
    // With a caption (the sidebar), the AMS box stands as tall as both text
    // lines, from the top of the word to the bottom of the caption, and the
    // caption sits under the word (owner, 2026-11-12). Without one, the box
    // keeps its 24px one-line size.
    const tall = Boolean(caption);
    return (
      <span
        role="img"
        aria-label={SITE_NAME}
        className={cx(
          css({
            display: "flex",
            alignItems: tall ? "stretch" : "center",
            gap: "6px",
            minWidth: 0,
          }),
          className,
        )}
      >
        {/* AMS in white on a red -> plum box (owner's pick "A" off a preview,
            2026-11-11, like the logo file), the same gradient in both themes.
            The 2px block margin trims the box to the letters' visible top
            and bottom rather than their line boxes. */}
        <span
          className={css({
            display: "grid",
            placeItems: "center",
            flex: "none",
            borderRadius: "9px",
          })}
          style={{
            background: BRAND_GRADIENT,
            ...(tall ? { paddingInline: 7, marginBlock: 2 } : { height: 24, paddingInline: 6, borderRadius: 8 }),
          }}
        >
          <BrandMark height={tall ? 18 : 14} fill="#fff" />
        </span>
        {/* The word, with the caption under it, both starting at the same
            left edge (owner, 2026-11-12; centred looked misaligned).
            21px word (was 22; owner 2026-11-12: it touched the Narrow button) so the row keeps the 10px gap beside it. */}
        <span
          className={css({
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            justifyContent: "center",
            minWidth: 0,
          })}
        >
          <span
            className={css({
              fontWeight: 650,
              letterSpacing: "-0.02em",
              whiteSpace: "nowrap",
              lineHeight: 1,
              color: "transparent",
            })}
            style={{
              fontSize: 21,
              background:
                "linear-gradient(90deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to))",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
            }}
          >
            {SITE_WORD}
          </span>
          {caption ? (
            // Normal case, plain gray (owner's pick "A" off a preview,
            // 2026-11-11): capitals here competed with "MAIN MENU" just below.
            <span
              className={css({
                marginTop: "2px",
                fontSize: "12.5px",
                lineHeight: "16px",
                fontWeight: 600,
                whiteSpace: "nowrap",
                color: "var(--colors-admin-muted)",
              })}
            >
              {caption}
            </span>
          ) : null}
        </span>
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={SITE_NAME}
      className={cx(
        css({ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }),
        className,
      )}
    >
      <BrandMark height={lg ? 26 : 22} />
      <span
        className={css({
          fontWeight: 650,
          letterSpacing: "-0.015em",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          minWidth: 0,
        })}
        style={{ color: ac.text, fontSize: lg ? 21 : 17.5, lineHeight: 1 }}
      >
        {SITE_WORD}
      </span>
    </span>
  );
}
