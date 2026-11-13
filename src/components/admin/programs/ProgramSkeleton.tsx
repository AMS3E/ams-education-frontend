import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { Bar, SkeletonKeyframes } from "../Skeleton";

// Loading shapes for the program page (server-safe, no hooks): the dark header
// card and the episode cards, the same sizes as ProgramHero / EpisodesList so
// nothing jumps when the real page lands.

export function HeroSkeleton() {
  return (
    <div aria-busy className={css({ marginBottom: "20px" })}>
      <div className={css({ minHeight: "28px", marginBottom: "16px" })}>
        <Bar w={160} h={12} />
      </div>
      <div
        className={css({
          display: "flex",
          alignItems: "flex-start",
          gap: "14px",
          borderRadius: "16px",
          padding: "14px",
          "@media (min-width: 640px)": { alignItems: "center", gap: "20px", padding: "18px 22px" },
        })}
        style={{ background: "#18181b", boxShadow: ac.shadowSm }}
      >
        <span className={css({ display: "block", flex: "none", width: "64px", aspectRatio: "346 / 600", borderRadius: "9px", "@media (min-width: 640px)": { width: "84px" } })} style={{ background: "rgba(255,255,255,0.08)" }} />
        <div className={css({ display: "grid", gap: "9px", flex: 1, maxWidth: "720px" })}>
          {[90, 220, 180, "100%", 260].map((w, i) => (
            <span key={i} style={{ display: "block", width: w, maxWidth: "100%", height: i === 1 ? 22 : i === 4 ? 30 : 12, borderRadius: i === 4 ? 999 : 8, background: "rgba(255,255,255,0.1)", animation: "admin-pulse 1.4s ease-in-out infinite" }} />
          ))}
        </div>
      </div>
      <SkeletonKeyframes />
    </div>
  );
}

export function EpisodesSkeleton() {
  return (
    <div aria-busy>
      <div className={css({ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" })}>
        <Bar w={110} h={20} />
        <span className={css({ marginLeft: "auto" })}>
          <Bar w={140} h={36} r={999} />
        </span>
      </div>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 140px), 1fr))",
          gap: "16px 12px",
          "@media (min-width: 640px)": { gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "18px 14px" },
        })}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <div key={i} className={css({ display: "grid", gap: "8px", alignContent: "start" })}>
            <span style={{ display: "block", aspectRatio: "16 / 9", borderRadius: 10, background: ac.skeleton, animation: "admin-pulse 1.4s ease-in-out infinite" }} />
            <Bar w="90%" h={13} />
            <Bar w="50%" h={11} />
          </div>
        ))}
      </div>
      <SkeletonKeyframes />
    </div>
  );
}
