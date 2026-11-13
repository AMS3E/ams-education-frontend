import { css } from "@/styled-system/css";

// The small picture after the dashboard's date (owner's pick "C" off a
// preview, 2026-11-11, "put the icon behind the date"): a rising sun in the
// early morning, the sun through the day, the moon at night, by Phnom Penh
// time. Kept quiet on purpose (the writers are senior): one 18px icon, the
// rays turning once every 30 s, the moon's stars twinkling, all of it still
// when the device asks for less motion.
//
// The hours are mid-November's: sunrise about 6:00 am, sunset about 5:45 pm.
// Across the year Phnom Penh's sunrise moves only 5:30-6:20 and sunset
// 5:35-6:25, so fixed cut-offs are close enough for a greeting.

export type DayPhase = "rise" | "sun" | "moon";

/** `minutes` = minutes since midnight, Phnom Penh time. */
export function dayPhase(minutes: number): DayPhase {
  if (minutes < 6 * 60 || minutes >= 18 * 60 + 15) return "moon";
  return minutes < 9 * 60 ? "rise" : "sun";
}

const sunColor = css({ color: "#f59e0b", _dark: { color: "#fbbf24" } });
const moonColor = css({ color: "#6366f1", _dark: { color: "#a5b4fc" } });
const rays = css({
  transformOrigin: "12px 12px",
  _motionSafe: { animation: "adminSpin 30s linear infinite" },
});
const twinkle = css({ _motionSafe: { animation: "adminTwinkle 3s ease-in-out infinite" } });
const box = css({ display: "block", flex: "none", overflow: "visible" });

function Rays() {
  return (
    <g className={rays} stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <line key={a} x1="12" y1="1.5" x2="12" y2="4" transform={`rotate(${a} 12 12)`} />
      ))}
    </g>
  );
}

export function TimeOfDayIcon({ minutes, size = 18 }: { minutes: number; size?: number }) {
  const phase = dayPhase(minutes);
  if (phase === "moon") {
    return (
      <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" className={`${box} ${moonColor}`}>
        <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="currentColor" />
        <circle className={twinkle} cx="18" cy="5" r="1.1" fill="currentColor" />
        <circle className={twinkle} style={{ animationDelay: "1.2s" }} cx="21" cy="9" r="0.8" fill="currentColor" />
      </svg>
    );
  }
  if (phase === "sun") {
    return (
      <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" className={`${box} ${sunColor}`}>
        <Rays />
        <circle cx="12" cy="12" r="5" fill="currentColor" />
      </svg>
    );
  }
  // Sunrise: the sun half up over a horizon line; the clip keeps the lower
  // rays out of sight below it.
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" className={`${box} ${sunColor}`}>
      <clipPath id="tod-horizon">
        <rect x="-4" y="-4" width="32" height="20" />
      </clipPath>
      <g clipPath="url(#tod-horizon)">
        <Rays />
        <circle cx="12" cy="16" r="5.5" fill="currentColor" />
      </g>
      <line x1="3" y1="16.5" x2="21" y2="16.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}
