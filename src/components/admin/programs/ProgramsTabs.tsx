"use client";

import { segButton, segTrack } from "../ui";
import { PageTabs } from "../SegThumb";
import { useCan } from "../shell/capabilities";
import { useT } from "../i18n";

// The Programs area's section switch (owner, 2026-11-10): the program list and
// Menus, the row of program icons under the site's header, which used to be
// its own item in the sidebar. Same pill switch as ArticlesTabs,
// in the page header. The strip edits a WordPress nav menu, so it keeps the
// Menus screen's gate (manage_options standing in for edit_theme_options, see
// nav.ts); without it the switch has one tab and is not drawn at all.

const isActive = (href: string, pathname: string) => pathname === href;

export default function ProgramsTabs() {
  const canMenus = useCan("manage_options");
  const t = useT();
  if (!canMenus) return null;
  const tabs = [
    { label: t("common.programs"), href: "/admin/programs" },
    { label: t("programs.menus"), href: "/admin/programs/menus" },
  ];

  return (
    <PageTabs group="programs" ariaLabel={t("programs.sections")} tabs={tabs} isActive={isActive} trackClass={segTrack} buttonClass={segButton} />
  );
}
