"use client";

import { segButton, segTrack } from "../ui";
import { PageTabs } from "../SegThumb";
import { useCan } from "../shell/capabilities";
import { useT } from "../i18n";

// The Programs area's section switch (owner, 2026-11-10): the program list,
// All episodes (2026-11-13: every episode, incl. those no program lists any
// more) and Menus, the row of program icons under the site's header, which
// used to be its own item in the sidebar. Same pill switch as ArticlesTabs,
// in the page header. The strip edits a WordPress nav menu, so its tab keeps
// the Menus screen's gate (manage_options standing in for
// edit_theme_options, see nav.ts).

const isActive = (href: string, pathname: string) => pathname === href;

export default function ProgramsTabs() {
  const canMenus = useCan("manage_options");
  const t = useT();
  const tabs = [
    { label: t("common.programs"), href: "/admin/programs" },
    { label: t("programs.allEpisodes"), href: "/admin/programs/episodes" },
    ...(canMenus ? [{ label: t("programs.menus"), href: "/admin/programs/menus" }] : []),
  ];

  return (
    <PageTabs group="programs" ariaLabel={t("programs.sections")} tabs={tabs} isActive={isActive} trackClass={segTrack} buttonClass={segButton} />
  );
}
