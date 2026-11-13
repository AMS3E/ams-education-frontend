"use client";

import { css } from "@/styled-system/css";
import { segButton, segTrack } from "../ui";
import { PageTabs } from "../SegThumb";
import { useT } from "../i18n";

// The Articles area's section switch: the list plus its taxonomy managers, kept
// together rather than dumped in Settings. A pill switch in the PAGE HEADER
// (2026-11-05 restyle — it used to be an underlined tab strip inside the card),
// between Refresh and the primary action. Rendered by the list, categories and
// tags screens (NOT the editor). The sidebar keeps a single "Articles" item.
const TABS = [
  { key: "common.articles", href: "/admin/articles" },
  { key: "common.categories", href: "/admin/articles/categories" },
  { key: "common.tags", href: "/admin/articles/tags" },
] as const;

const isActive = (href: string, pathname: string) =>
  href === "/admin/articles" ? pathname === href : pathname.startsWith(href);

export default function ArticlesTabs() {
  const t = useT();
  const tabs = TABS.map((tab) => ({ label: t(tab.key), href: tab.href }));
  return (
    <PageTabs group="articles" ariaLabel={t("articles.tabs.label")} tabs={tabs} isActive={isActive} trackClass={segTrack} buttonClass={segButton} />
  );
}

/** The row of controls at the top of a card (search, actions) — where the old
 *  tab strip's `trailing` slot used to put them on Categories and Tags. */
export const cardToolbarClass = css({
  display: "flex",
  alignItems: "center",
  gap: "8px",
  flexWrap: "wrap",
  padding: "12px 16px",
  borderBottom: "1px solid var(--colors-admin-row-line)",
});
