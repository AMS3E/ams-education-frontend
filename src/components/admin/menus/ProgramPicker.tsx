"use client";

import { useRef, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import { fieldClass } from "../ui";
import { Popover, optionClass, popSearchClass } from "../Popover";
import type { ProgramItem } from "@/lib/admin/programs";
import { useT } from "../i18n";

// The Link field's program chooser (owner's pick, 2026-11-10): whoever adds a
// strip item picks the program by name and never needs its address. The item
// is then TIED to the program (see MenuLink in menu-actions.ts), so a later
// change to the program's address cannot break the strip.
//
// Only programs that are ON THE SITE are offered: published, and known to the
// public site's routing registry (the BFF sets `publicPath` exactly then). A
// draft has no public page yet, and the public strip drops a tied item it
// cannot route, so offering one would add an icon that shows on neither site.
//
// The list is the Articles filter menus' popover (search on top, Enter takes
// the first match), with each program's poster as the row's lead.

const thumb = css({ width: "22px", height: "38px", borderRadius: "4px", objectFit: "cover", flex: "none" });

function Poster({ src }: { src: string }) {
  if (!src) return <span className={thumb} style={{ background: ac.fill, display: "inline-block" }} />;
  // eslint-disable-next-line @next/next/no-img-element -- the CMS's own CDN URLs; next/image needs remotePatterns for the S3 host
  return <img src={src} alt="" className={thumb} />;
}

export default function ProgramPicker({
  programs,
  loading,
  error,
  value,
  onPick,
  open,
  onOpenChange,
}: {
  /** Every program from the Programs list; filtered to the routable ones here. */
  programs: ProgramItem[];
  loading: boolean;
  error: boolean;
  /** The tied program's post id; 0 = none picked yet. */
  value: number;
  onPick: (p: ProgramItem) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const btnRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [q, setQ] = useState("");

  const onSite = programs.filter((p) => p.publicPath);
  const picked = value ? programs.find((p) => p.id === value) : undefined;
  const pickedOnSite = !!picked?.publicPath;

  const needle = q.trim().toLowerCase();
  const shown = needle ? onSite.filter((p) => p.title.toLowerCase().includes(needle)) : onSite;

  const openMenu = () => {
    setAnchor(btnRef.current?.getBoundingClientRect() ?? null);
    setQ("");
    onOpenChange(true);
  };
  const pick = (p: ProgramItem) => {
    onPick(p);
    onOpenChange(false);
  };

  let label: React.ReactNode;
  if (picked) label = picked.title;
  else if (value) label = loading ? t("programs.loadingProgramsDots") : t("programs.programNumber", { id: value });
  else label = loading ? t("programs.loadingProgramsDots") : t("programs.chooseProgram");

  return (
    <div className={css({ display: "grid", gap: "6px", minWidth: 0, flex: 1 })}>
      <button
        ref={btnRef}
        type="button"
        onClick={openMenu}
        disabled={loading && !value}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cx(
          fieldClass,
          css({
            display: "flex",
            alignItems: "center",
            gap: "10px",
            textAlign: "left",
            cursor: "pointer",
            height: "auto",
            minHeight: "44px",
            paddingTop: "4px",
            paddingBottom: "4px",
            _disabled: { cursor: "default", opacity: 0.7 },
          }),
        )}
        style={{ color: picked ? ac.text : ac.muted }}
      >
        {picked ? <Poster src={picked.poster} /> : <Icon name="programs" size={16} strokeWidth={2} style={{ color: ac.muted, flex: "none" }} />}
        <span className={css({ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>{label}</span>
        <Icon name="chevronDown" size={14} strokeWidth={2} style={{ color: ac.muted, flex: "none" }} />
      </button>

      {error ? (
        <p className={css({ margin: 0, fontSize: "12.5px", lineHeight: 1.5 })} style={{ color: ac.danger }}>
          {t("programs.pickerLoadFailed")}
        </p>
      ) : value && !loading && !pickedOnSite ? (
        <p className={css({ margin: 0, fontSize: "12.5px", lineHeight: 1.5 })} style={{ color: ac.warn }}>
          {t("programs.pickerNotOnSite")}
        </p>
      ) : null}

      {open && anchor ? (
        <Popover anchor={anchor} width={Math.max(300, anchor.width)} onClose={() => onOpenChange(false)} ariaLabel={t("programs.chooseProgram")}>
          <div className={css({ position: "relative", padding: "8px 8px 4px", flex: "none" })}>
            <Icon name="search" size={15} strokeWidth={2} style={{ position: "absolute", left: 18, top: 17, color: ac.muted, pointerEvents: "none" }} />
            <input
              autoFocus
              type="search"
              className={popSearchClass}
              placeholder={t("programs.findProgram")}
              aria-label={t("programs.findProgram")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && shown[0]) {
                  e.preventDefault();
                  pick(shown[0]);
                }
              }}
            />
          </div>
          <div role="listbox" aria-label={t("programs.programsOnSite")} className={css({ flex: "1 1 auto", minHeight: 0, maxHeight: "340px", overflowY: "auto", overscrollBehavior: "contain", padding: "4px 6px 6px" })}>
            {shown.map((p) => {
              const on = p.id === value;
              return (
                <button key={p.id} type="button" role="option" aria-selected={on} className={optionClass} style={{ fontWeight: on ? 500 : 400 }} onClick={() => pick(p)}>
                  <Poster src={p.poster} />
                  <span className={css({ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>{p.title}</span>
                  {on ? <Icon name="check" size={16} strokeWidth={2} style={{ color: ac.accentText, flex: "none" }} /> : null}
                </button>
              );
            })}
            {shown.length === 0 ? (
              <div className={css({ padding: "14px 10px", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
                {needle ? t("programs.pickerNoMatch", { q: q.trim() }) : loading ? t("programs.loadingProgramsDots") : t("programs.pickerNone")}
              </div>
            ) : null}
          </div>
        </Popover>
      ) : null}
    </div>
  );
}
