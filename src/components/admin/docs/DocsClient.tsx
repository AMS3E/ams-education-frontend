"use client";

import { useEffect, useState } from "react";
import { css } from "@/styled-system/css";
import { Icon } from "../icons";
import type { TocItem } from "@/lib/admin/docs-content";

/* -------------------------------------------------------------------------- *
 * The two parts of the Docs screen that run in the browser.
 * -------------------------------------------------------------------------- */

/** "On this page": every ## and ### of the page. The heading you are reading
 *  is marked, following the scroll (the last heading above the top fifth of
 *  the window). */
export function DocsToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const heads = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (!heads.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.2;
      let current = heads[0].id;
      for (const h of heads) {
        if (h.getBoundingClientRect().top <= line) current = h.id;
        else break;
      }
      // At the very bottom, the last heading wins even if it never reached
      // the line (a short last section).
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = heads[heads.length - 1].id;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items]);

  return (
    <nav aria-label="On this page" className={css({ position: "sticky", top: "24px", display: "grid", gap: "10px" })}>
      <div className={css({ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", fontWeight: 650, color: "var(--colors-admin-text)" })}>
        <Icon name="list" size={15} strokeWidth={2} />
        On this page
      </div>
      <ul className={css({ listStyle: "none", margin: 0, padding: 0, display: "grid", borderLeft: "1px solid var(--colors-admin-border)" })}>
        {items.map((i) => {
          const on = i.id === active;
          return (
            <li key={i.id}>
              <a
                href={`#${i.id}`}
                aria-current={on ? "location" : undefined}
                className={css({
                  display: "block",
                  marginLeft: "-1px",
                  padding: "5px 0 5px 14px",
                  borderLeft: "2px solid transparent",
                  fontSize: "13.5px",
                  lineHeight: 1.45,
                  textDecoration: "none",
                  color: "var(--colors-admin-muted)",
                  transition: "color token(durations.adminFast) ease, border-color token(durations.adminFast) ease",
                  _pointerHover: { color: "var(--colors-admin-text)" },
                  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "1px", borderRadius: "4px" },
                  // Neutral like the contents list: the section you are in
                  // in full text colour, with a dark bar on the line.
                  "&[aria-current=location]": { color: "var(--colors-admin-text)", fontWeight: 600, borderLeftColor: "var(--colors-admin-text)" },
                })}
                style={{ paddingLeft: i.level === 3 ? 26 : undefined }}
              >
                {i.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Copies the page as Markdown: to paste into a chat with an AI, a message or
 *  a document. Falls back to "Couldn't copy" when the browser refuses. */
export function CopyPageButton({ title, raw }: { title: string; raw: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(t);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`# ${title}\n\n${raw}\n`);
      setState("done");
    } catch {
      setState("failed");
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={css({
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        height: "calc(36px * var(--admin-text, 1))",
        padding: "0 14px",
        borderRadius: "10px",
        border: "1px solid var(--colors-admin-border)",
        background: "var(--colors-admin-surface)",
        color: "var(--colors-admin-text)",
        fontFamily: "inherit",
        fontSize: "14px",
        fontWeight: 500,
        cursor: "pointer",
        flex: "none",
        transition: "background-color token(durations.adminFast) ease",
        _pointerHover: { background: "var(--colors-admin-fill)" },
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
      })}
    >
      <Icon name={state === "done" ? "check" : "copy"} size={15} strokeWidth={2} />
      {state === "done" ? "Copied" : state === "failed" ? "Couldn't copy" : "Copy page"}
    </button>
  );
}
