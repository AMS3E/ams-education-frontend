import type { MessageKey, Translate } from "@/lib/i18n";

/** The four WordPress roles the glossary names (role.* keys in parts/common.ts). */
const KNOWN_ROLES: Record<string, MessageKey> = {
  administrator: "role.administrator",
  editor: "role.editor",
  author: "role.author",
  contributor: "role.contributor",
};

/** "seo_manager" → "Seo Manager"; two roles → "Author, Contributor".
 *
 *  A WordPress account can hold SEVERAL roles (this site does it — an Author
 *  who is also a Contributor), and the old `roles[0]` label silently hid every
 *  role but the first. Roles are Latin slugs, so the capitalisation is safe.
 *  Shared by the sidebar chip, the profile screen and the Users list so the
 *  three can never disagree again.
 *
 *  `t` (optional, 2026-11-12): the reader's translator. With it, the four
 *  glossary roles come out in the reader's language; unknown slugs keep the
 *  Latin prettifying either way. Without it, the output is today's English. */
export function roleLabel(roles: readonly string[], t?: Translate): string {
  const pretty = roles
    .map((raw) => {
      const slug = raw.trim();
      const key = KNOWN_ROLES[slug];
      if (key && t) return t(key);
      return slug.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    })
    .filter(Boolean);
  return pretty.length ? pretty.join(", ") : "—";
}
