"use client";

// The SEO workbench's sweep list: every article with its search-appearance
// vitals, each row opening the Yoast-style panel (/admin/seo/[id]). Table
// anatomy copied from UsersView (the list reference) — minus the checkbox
// column, because no bulk action exists here and a checkbox would promise one.

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { css } from "@/styled-system/css";
import { ac, type Status } from "../tokens";
import { Icon } from "../icons";
import { SearchInput } from "../Dropdown";
import { Surface, PageHeader, Button, StatusPill, Table, Th, Td, Tr, TableFooter, EmptyState } from "../ui";
import type { SeoListResult } from "@/lib/admin/seo";
import { useI18n } from "../i18n";
import { statusLabel } from "../articles/article-i18n";

const PER_PAGE = 20;

function toStatus(raw: string): Status {
  return raw === "publish" ? "Published" : raw === "pending" ? "Pending" : raw === "private" ? "Private" : "Draft";
}

/** Green check + label, or a muted dash + label — status is never colour alone. */
function Vital({ ok, okLabel, missLabel, warn = false }: { ok: boolean; okLabel: string; missLabel: string; warn?: boolean }) {
  return (
    <span className={css({ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12.5px", whiteSpace: "nowrap" })} style={{ color: ok ? ac.good : warn ? ac.warn : ac.muted }}>
      <Icon name={ok ? "check" : "minus"} size={13} strokeWidth={2.2} style={{ flex: "none" }} />
      {ok ? okLabel : missLabel}
    </span>
  );
}

export default function SeoListScreen({
  result,
  query,
}: {
  /** null = the read failed (non-auth); the table shows its error state. */
  result: SeoListResult | null;
  query: { q: string; page: number };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, intl } = useI18n();

  const go = (next: { q?: string; page?: number }) => {
    const q = next.q ?? query.q;
    const page = next.page ?? 1;
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (page > 1) p.set("page", String(page));
    const qs = p.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get("q");
    go({ q: typeof v === "string" ? v.trim() : "" });
  };

  const items = result?.items ?? [];
  const total = result?.total ?? 0;
  const totalPages = result?.totalPages ?? 1;
  const start = total === 0 ? 0 : (query.page - 1) * PER_PAGE + 1;
  const end = start === 0 ? 0 : start + items.length - 1;

  return (
    <div className={css({ maxWidth: "1440px" })}>
      <PageHeader
        trail={[{ label: t("articles.seo.site") }, { label: t("articles.page.seo") }]}
        title={t("articles.page.seo")}
        sub={result ? t("articles.seo.listSub", { count: total.toLocaleString(intl) }) : t("articles.seo.listSubEmpty")}
      />

      <div className={css({ display: "flex", alignItems: "center", gap: "10px", marginTop: "20px", flexWrap: "wrap" })}>
        <form onSubmit={onSearch} className={css({ display: "flex" })}>
          <SearchInput placeholder={t("articles.seo.searchPlaceholder")} name="q" defaultValue={query.q} width="300px" />
        </form>
      </div>

      <Surface style={{ marginTop: "16px", overflow: "hidden" }}>
        <Table>
          <thead>
            <tr>
              <Th>{t("common.article")}</Th>
              <Th width="110px">{t("articles.list.status")}</Th>
              <Th width="170px">{t("articles.seo.title")}</Th>
              <Th width="190px">{t("articles.seo.metaDesc")}</Th>
              <Th width="150px">{t("articles.seo.focusKw")}</Th>
              <Th width="110px">{t("articles.list.date")}</Th>
            </tr>
          </thead>
          <tbody>
            {result === null ? (
              <tr>
                <Td colSpan={6}>
                  <EmptyState icon="x" title={t("articles.list.loadFailed")} body={t("articles.seo.reload")} />
                </Td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <Td colSpan={6}>
                  <EmptyState icon="search" title={t("articles.list.noMatch")} body={t(query.q ? "articles.seo.tryClearing" : "articles.seo.noArticles")} />
                </Td>
              </tr>
            ) : (
              items.map((row) => (
                <Tr key={row.id}>
                  <Td>
                    {/* The title cell carries the link — the row is never the link. */}
                    <Link
                      href={`/admin/seo/${row.id}`}
                      className={css({ fontSize: "13.5px", fontWeight: 500, display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "460px", _hover: { textDecoration: "underline" } })}
                      style={{ color: ac.text }}
                    >
                      {row.title}
                    </Link>
                  </Td>
                  <Td>
                    <StatusPill status={toStatus(row.status)} label={statusLabel(t, toStatus(row.status), true)} />
                  </Td>
                  <Td>
                    <Vital ok={!!row.seoTitle} okLabel={t("articles.seo.custom")} missLabel={t("articles.seo.headline")} />
                  </Td>
                  <Td>
                    {/* An absent description is a WARN when there's no excerpt
                        either — Google then improvises from the body. */}
                    <Vital ok={!!row.seoDescription} okLabel={t("articles.seo.written")} missLabel={row.hasExcerpt ? t("common.excerpt") : t("articles.seo.none")} warn={!row.hasExcerpt} />
                  </Td>
                  <Td>
                    <Vital ok={!!row.focusKeyphrase} okLabel={t("articles.seo.set")} missLabel="—" />
                  </Td>
                  <Td>
                    <span className={css({ fontSize: "12.5px", whiteSpace: "nowrap" })} style={{ color: ac.muted }}>
                      {row.date}
                    </span>
                  </Td>
                </Tr>
              ))
            )}
          </tbody>
        </Table>
        <TableFooter>
          <span>{total === 0 ? t("articles.list.noResults") : t("articles.seo.range", { start, end, total: total.toLocaleString(intl) })}</span>
          <span className={css({ display: "flex", gap: "6px" })}>
            <Button size="sm" icon="chevronLeft" disabled={query.page <= 1} onClick={() => go({ page: query.page - 1 })}>
              {t("articles.seo.previous")}
            </Button>
            <Button size="sm" iconRight="chevronRight" disabled={query.page >= totalPages} onClick={() => go({ page: query.page + 1 })}>
              {t("articles.seo.next")}
            </Button>
          </span>
        </TableFooter>
      </Surface>
    </div>
  );
}
