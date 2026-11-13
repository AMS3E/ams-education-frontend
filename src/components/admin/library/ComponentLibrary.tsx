"use client";

import { useState, type ReactNode } from "react";
import { css, cx } from "@/styled-system/css";
import { ac, BRAND_GRADIENT, type Status } from "../tokens";
import { Icon, ICONS, type IconName } from "../icons";
import {
  Badge,
  Breadcrumb,
  Button,
  buttonClass,
  CardHeader,
  Checkbox,
  EmptyState,
  Field,
  FormCard,
  FormGrid,
  GroupHeading,
  IconButton,
  IconTile,
  Input,
  PageHeader,
  SaveBar,
  SavedPill,
  Segmented,
  segButton,
  segTrack,
  SkelTile,
  StatusPill,
  Surface,
  Table,
  TableFooter,
  Td,
  Textarea,
  TextButton,
  DeleteButton,
  FormArea,
  Toast,
  RemovableChip,
  Spinner,
  PictureButton,
  PictureLabel,
  pictureButtonClass,
  pictureSlotClass,
  PictureSlotEmpty,
  ReplaceStrip,
  AddTile,
  FrostedBar,
  Th,
  Tr,
  type BadgeTone,
  type ButtonVariant,
  type SaveMessage,
  type TileTone,
} from "../ui";
import { SegThumb } from "../SegThumb";
import { Dropdown, SearchInput } from "../Dropdown";
import { FilterMenu, DateFilter } from "../FilterMenu";
import { DateRangeControl, fmtRange } from "../DateRangePopover";
import { Popover, optionClass, popHeadClass } from "../Popover";
import RefreshButton from "../RefreshButton";
import Dialog from "../Dialog";
import ConfirmDialog from "../ConfirmDialog";
import Drawer from "../Drawer";
import Lightbox from "../Lightbox";
import ThemeControl from "../ThemeControl";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import { BrandLockup, BrandMark } from "../brand";
import { TimeOfDayIcon } from "../TimeOfDayIcon";
import { Delta, ShareRule } from "../charts";
import type { DateRange } from "@/lib/admin/constants";

// The component library page (/admin/components, admins only). Every demo
// below is the real component from the shared files, so when one of them
// changes, this page changes with it. Demo state lives here and goes nowhere:
// nothing on this page writes to WordPress.
//
// Adding a component to ui.tsx (or a new shared file)? Add a specimen here.

/* -------------------------------------------------------------------------- *
 * Page furniture
 * -------------------------------------------------------------------------- */

const SECTIONS = [
  { id: "colours", label: "Colours" },
  { id: "typography", label: "Typography" },
  { id: "buttons", label: "Buttons" },
  { id: "forms", label: "Form parts" },
  { id: "menus", label: "Menus & tabs" },
  { id: "status", label: "Status" },
  { id: "containers", label: "Containers" },
  { id: "picture", label: "On a picture" },
  { id: "data", label: "Data" },
  { id: "brand", label: "Brand & icons" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function Section({ id, title, count, children }: { id: SectionId; title: string; count?: string; children: ReactNode }) {
  return (
    <section id={id} className={css({ display: "grid", gap: "14px", scrollMarginTop: "16px" })}>
      <GroupHeading title={title} count={count} />
      {children}
    </section>
  );
}

/** One labelled sample: a quiet name over the thing itself. */
function Specimen({ name, note, children, className }: { name: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx(css({ display: "grid", gap: "10px", alignContent: "start", minWidth: 0 }), className)}>
      <div className={css({ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" })}>
        <span className={css({ fontSize: "13px", fontWeight: 600 })}>{name}</span>
        {note ? (
          <span className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
            {note}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/** A card of specimens laid out in a responsive grid. */
function Board({ children, min = 260 }: { children: ReactNode; min?: 200 | 260 | 340 }) {
  return (
    <Surface>
      <div className={BOARD_GRID[min]}>{children}</div>
    </Surface>
  );
}

const BOARD_GRID: Record<200 | 260 | 340, string> = {
  200: css({ display: "grid", gap: "28px 24px", padding: "24px", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }),
  260: css({ display: "grid", gap: "28px 24px", padding: "24px", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }),
  340: css({ display: "grid", gap: "28px 24px", padding: "24px", gridTemplateColumns: "repeat(auto-fill, minmax(min(340px, 100%), 1fr))" }),
};

const row = css({ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" });

/* -------------------------------------------------------------------------- *
 * Colours
 * -------------------------------------------------------------------------- */

const COLOUR_GROUPS: { title: string; swatches: { name: string; value: string; note: string }[] }[] = [
  {
    title: "Surfaces",
    swatches: [
      { name: "canvas", value: ac.canvas, note: "the gray ground" },
      { name: "surface", value: ac.surface, note: "every card" },
      { name: "fill", value: ac.fill, note: "gray pills, row hover" },
      { name: "fillHover", value: ac.fillHover, note: "gray pill on hover" },
      { name: "thumb", value: ac.thumb, note: "picked pill in a switch" },
      { name: "surfaceSunken", value: ac.surfaceSunken, note: "recessed bands" },
      { name: "border", value: ac.border, note: "hairlines" },
      { name: "rowLine", value: ac.rowLine, note: "table row rules" },
    ],
  },
  {
    title: "Ink",
    swatches: [
      { name: "text", value: ac.text, note: "primary text" },
      { name: "sub", value: ac.sub, note: "secondary text" },
      { name: "muted", value: ac.muted, note: "meta, table headers" },
      { name: "faint", value: ac.faint, note: "placeholders only" },
    ],
  },
  {
    title: "Accent",
    swatches: [
      { name: "accent", value: ac.accent, note: "actions, selection" },
      { name: "accentHover", value: ac.accentHover, note: "accent on hover" },
      { name: "accentText", value: ac.accentText, note: "clickable text" },
      { name: "accentTint", value: ac.accentTint, note: "selected row" },
    ],
  },
  {
    title: "Status",
    swatches: [
      { name: "good", value: ac.good, note: "published, success" },
      { name: "goodTint", value: ac.goodTint, note: "behind good" },
      { name: "warn", value: ac.warn, note: "pending, caution" },
      { name: "warnTint", value: ac.warnTint, note: "behind warn" },
      { name: "danger", value: ac.danger, note: "errors" },
      { name: "dangerTint", value: ac.dangerTint, note: "behind danger" },
      { name: "dangerFill", value: ac.dangerFill, note: "delete buttons" },
    ],
  },
  {
    title: "Data",
    swatches: [
      { name: "data", value: ac.data, note: "chart series 1" },
      { name: "cat2", value: ac.cat2, note: "chart series 2" },
      { name: "cat3", value: ac.cat3, note: "chart series 3" },
      { name: "cat4", value: ac.cat4, note: "chart series 4" },
      { name: "bar", value: ac.bar, note: "quiet chart bars" },
      { name: "toast", value: ac.toast, note: "toasts, Saved pill" },
    ],
  },
];

function Swatch({ name, value, note }: { name: string; value: string; note: string }) {
  return (
    <div className={css({ display: "grid", gap: "8px", minWidth: 0 })}>
      <div
        className={css({ height: "56px", borderRadius: "12px" })}
        style={{ background: value, boxShadow: `inset 0 0 0 1px ${ac.border}` }}
      />
      <div className={css({ display: "grid", gap: "1px", minWidth: 0 })}>
        <span className={css({ fontSize: "13px", fontWeight: 600 })}>{name}</span>
        <span className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
          {note}
        </span>
      </div>
    </div>
  );
}

function ColoursSection() {
  return (
    <Section id="colours" title="Colours" count="flip with the theme switch above">
      {COLOUR_GROUPS.map((g) => (
        <Surface key={g.title}>
          <CardHeader title={g.title} />
          <div className={css({ display: "grid", gap: "20px 16px", padding: "0 24px 24px", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))" })}>
            {g.swatches.map((s) => (
              <Swatch key={s.name} {...s} />
            ))}
          </div>
        </Surface>
      ))}
      <Surface>
        <CardHeader title="Brand gradient" sub="Only on the brand mark and the current menu item" />
        <div className={css({ padding: "0 24px 24px" })}>
          <div className={css({ height: "56px", borderRadius: "12px" })} style={{ background: BRAND_GRADIENT }} />
        </div>
      </Surface>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Typography
 * -------------------------------------------------------------------------- */

const TYPE_SCALE: { name: string; spec: string; className: string; colour?: string; sample: string }[] = [
  {
    name: "Page title",
    spec: "34px · 650",
    className: css({ fontSize: "34px", fontWeight: 650, letterSpacing: "-0.03em", lineHeight: 1.05 }),
    sample: "Articles",
  },
  {
    name: "Card title",
    spec: "17px · 600",
    className: css({ fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", lineHeight: 1.3 }),
    sample: "Top stories this week",
  },
  {
    name: "Group heading",
    spec: "15px · 600",
    className: css({ fontSize: "15px", fontWeight: 600, letterSpacing: "-0.01em" }),
    sample: "November 2026",
  },
  {
    name: "Page subtitle",
    spec: "15px · sub",
    className: css({ fontSize: "15px", lineHeight: 1.5 }),
    colour: ac.sub,
    sample: "Write, schedule and publish stories.",
  },
  {
    name: "Body",
    spec: "14px · 400",
    className: css({ fontSize: "14px", lineHeight: 1.5 }),
    sample: "The admin's everyday text size, used in forms, lists and dialogs.",
  },
  {
    name: "Field label",
    spec: "13px · 500",
    className: css({ fontSize: "13px", fontWeight: 500 }),
    sample: "Featured image",
  },
  {
    name: "Meta",
    spec: "13px · muted",
    className: css({ fontSize: "13px" }),
    colour: ac.muted,
    sample: "Updated 2 minutes ago",
  },
  {
    name: "Hint",
    spec: "12px · muted",
    className: css({ fontSize: "12px" }),
    colour: ac.muted,
    sample: "JPEG, PNG or WebP, up to 4 MB",
  },
];

function TypographySection() {
  return (
    <Section id="typography" title="Typography" count="Plus Jakarta Sans for Latin, Battambang for Khmer">
      <Surface>
        {TYPE_SCALE.map((t, i) => (
          <div
            key={t.name}
            className={css({
              display: "grid",
              gridTemplateColumns: "160px minmax(0, 1fr)",
              alignItems: "baseline",
              gap: "16px",
              padding: "16px 24px",
              "@media (max-width: 640px)": { gridTemplateColumns: "1fr", gap: "6px" },
            })}
            style={i > 0 ? { borderTop: `1px solid ${ac.rowLine}` } : undefined}
          >
            <div className={css({ display: "grid", gap: "1px" })}>
              <span className={css({ fontSize: "13px", fontWeight: 600 })}>{t.name}</span>
              <span className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
                {t.spec}
              </span>
            </div>
            <div className={t.className} style={t.colour ? { color: t.colour } : undefined}>
              {t.sample}
            </div>
          </div>
        ))}
      </Surface>
      <Board min={340}>
        <Specimen name="Khmer" note="falls through to Battambang, letter by letter">
          <div className={css({ display: "grid", gap: "8px" })}>
            <div className={css({ fontSize: "24px", fontWeight: 600, lineHeight: 1.5 })}>ព័ត៌មាន និង កម្សាន្ត</div>
            <div className={css({ fontSize: "14px", lineHeight: 1.7 })} style={{ color: ac.sub }}>
              ព័ត៌មានថ្មីៗ ប្រចាំថ្ងៃ សម្រាប់អ្នកអានទាំងអស់គ្នា
            </div>
          </div>
        </Specimen>
        <Specimen name="Mixed line" note="how a real article title reads">
          <div className={css({ fontSize: "15px", fontWeight: 600, lineHeight: 1.6 })}>
            AMS Infotainment ៖ កម្មវិធីថ្មី Season 2 ចាប់ផ្តើមថ្ងៃនេះ
          </div>
        </Specimen>
        <Specimen name="Figures" note="tabular, so columns line up">
          <div className={css({ fontSize: "14px", fontVariantNumeric: "tabular-nums", display: "grid", gap: "2px" })}>
            <span>12,480 views</span>
            <span>1,207 views</span>
            <span>98 views</span>
          </div>
        </Specimen>
      </Board>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Buttons
 * -------------------------------------------------------------------------- */

const BUTTON_VARIANTS: { variant: ButtonVariant; title: string; label: string; note: string }[] = [
  { variant: "primary", title: "Primary", label: "Publish", note: "one per screen" },
  { variant: "secondary", title: "Secondary", label: "Preview", note: "the default" },
  { variant: "ghost", title: "Ghost", label: "Cancel", note: "quiet actions" },
  { variant: "danger", title: "Danger", label: "Delete", note: "confirm boxes only" },
  { variant: "dangerGhost", title: "Danger, quiet", label: "Discard", note: "a quiet red action that is not a delete" },
];

function ButtonsSection() {
  const [fetchedAt, setFetchedAt] = useState(() => Date.now() - 2 * 60_000);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      setRefreshing(false);
      setFetchedAt(Date.now());
    }, 1200);
  };

  return (
    <Section id="buttons" title="Buttons" count="pills on a page, radius 6 inside a form · Button · IconButton · TextButton · DeleteButton">
      <Board>
        {BUTTON_VARIANTS.map((b) => (
          <Specimen key={b.variant} name={b.title} note={b.note}>
            <div className={row}>
              <Button variant={b.variant}>{b.label}</Button>
              <Button variant={b.variant} size="sm">
                {b.label}
              </Button>
              <Button variant={b.variant} disabled>
                {b.label}
              </Button>
            </div>
          </Specimen>
        ))}
        <Specimen name="With an icon" note="left or right">
          <div className={row}>
            <Button variant="primary" icon="plus">
              New article
            </Button>
            <Button icon="upload">Upload</Button>
            <Button variant="ghost" iconRight="arrowRight">
              Next
            </Button>
          </div>
        </Specimen>
        <Specimen name="Icon button" note="round; ghost and secondary">
          <div className={row}>
            <IconButton name="pencil" label="Edit" />
            <IconButton name="copy" label="Copy" />
            <IconButton name="trash" label="Delete" />
            <IconButton name="x" label="Close" variant="secondary" />
            <IconButton name="x" label="Close" variant="secondary" size="sm" />
          </div>
        </Specimen>
        <Specimen name="Link as a button" note="buttonClass, for real links">
          <div className={row}>
            <a href="#buttons" className={buttonClass("secondary", "md")}>
              Open in new tab
            </a>
          </div>
        </Specimen>
        <Specimen name="Inside a form" note="the same buttons under data-form: radius 6, 32px">
          <FormArea className={css({ display: "grid", gap: "10px" })}>
            <div className={row}>
              <Button variant="primary">Save changes</Button>
              <Button>Preview</Button>
              <Button variant="ghost">Cancel</Button>
              <IconButton name="pencil" label="Edit" variant="secondary" />
            </div>
            <div className={row}>
              <Button variant="primary" size="sm">
                Save
              </Button>
              <Button size="sm">Export</Button>
              <DeleteButton size="sm" label="Delete tag…" armedLabel="Click again to delete" onConfirm={() => {}} />
            </div>
          </FormArea>
        </Specimen>
        <Specimen name="Large" note="lg, 40px: the article editor's bars">
          <div className={row}>
            <Button variant="primary" size="lg">
              Publish
            </Button>
            <Button size="lg" icon="settings">
              Settings
            </Button>
            <IconButton name="undo" label="Undo" size="lg" />
            <IconButton name="plus" label="Add block" size="lg" variant="primary" />
          </div>
        </Specimen>
        <Specimen name="Busy" note="busy swaps the icon for the spinner">
          <div className={row}>
            <Button variant="primary" busy disabled>
              Saving…
            </Button>
            <span style={{ color: ac.muted }}>
              <Spinner size={16} />
            </span>
          </div>
        </Specimen>
        <Specimen name="Text button" note="words, not a pill: under pictures, row actions">
          <div className={css({ display: "grid", gap: "10px" })}>
            <div className={row}>
              <TextButton>See all</TextButton>
              <TextButton tone="ink">Edit</TextButton>
              <TextButton tone="muted">Remove</TextButton>
              <TextButton tone="danger">Trash</TextButton>
            </div>
            <div className={row}>
              <TextButton size="sm">Replace</TextButton>
              <TextButton size="sm" tone="muted">
                Remove
              </TextButton>
            </div>
          </div>
        </Specimen>
        <Specimen name="Delete, two-step" note="THE delete: click once to arm, again within 3s to confirm">
          <div className={css({ display: "grid", gap: "10px" })}>
            <div className={row}>
              <DeleteButton label="Move to trash…" armedLabel="Click again to move to trash" onConfirm={() => {}} />
              <DeleteButton size="sm" label="Delete tag…" armedLabel="Click again: 12 stories lose it" onConfirm={() => {}} />
            </div>
            <div className={row}>
              <DeleteButton look="text" label="Trash" armedLabel="Click again to trash" onConfirm={() => {}} />
              <DeleteButton look="icon" label="Remove" armedLabel="Click again" onConfirm={() => {}} />
              <span className={css({ display: "inline-flex", padding: "8px", borderRadius: "8px" })} style={{ background: "linear-gradient(135deg, #2f4f7a, #8a2a46)" }}>
                <DeleteButton look="picture" size="sm" label="Move to trash" armedLabel="Click again to trash" onConfirm={() => {}} />
              </span>
            </div>
          </div>
        </Specimen>
        <Specimen name="Refresh" note="click it">
          <div className={row}>
            <RefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={refresh} />
          </div>
        </Specimen>
      </Board>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Form parts
 * -------------------------------------------------------------------------- */

const CHIPS = ["Concert", "ភ្នំពេញ", "Season 2"];

function FormsSection() {
  const [boxes, setBoxes] = useState({ a: true, b: false });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<SaveMessage | null>(null);
  const [saved, setSaved] = useState(false);
  const [q, setQ] = useState("");
  const [toast, setToast] = useState(false);
  const [chips, setChips] = useState(CHIPS);

  const save = () => {
    setBusy(true);
    setMsg(null);
    window.setTimeout(() => {
      setBusy(false);
      setMsg({ kind: "ok", text: "Saved (demo, nothing was sent)" });
    }, 900);
  };

  const flashSaved = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };

  return (
    <Section id="forms" title="Form parts" count="outlined fields · Field · Input · Textarea · Checkbox · SearchInput · SaveBar · SavedPill">
      <Board>
        <Specimen name="Input" note="required, optional, (!) hint">
          <div className={css({ display: "grid", gap: "12px" })}>
            <Field label="Title" required>
              <Input placeholder="Write a headline" />
            </Field>
            <Field label="Video URL" optional info="Vimeo and YouTube links play on the site.">
              <Input placeholder="https://vimeo.com/…" />
            </Field>
          </div>
        </Specimen>
        <Specimen name="Input, disabled">
          <Field label="Slug" hint="Set by AMS Permalink">
            <Input defaultValue="tv-show/season-2" disabled />
          </Field>
        </Specimen>
        <Specimen name="Search">
          <SearchInput placeholder="Search articles" value={q} onValueChange={setQ} />
        </Specimen>
        <Specimen name="Textarea">
          <Field label="Excerpt">
            <Textarea rows={3} placeholder="One or two sentences" />
          </Field>
        </Specimen>
        <Specimen name="Checkbox" note="ticked, empty, mixed, disabled">
          <div className={row}>
            <Checkbox label="Ticked" checked={boxes.a} onChange={(v) => setBoxes((s) => ({ ...s, a: v }))} />
            <Checkbox label="Empty" checked={boxes.b} onChange={(v) => setBoxes((s) => ({ ...s, b: v }))} />
            <Checkbox label="Mixed" checked={false} indeterminate onChange={() => {}} />
            <Checkbox label="Disabled" checked disabled onChange={() => {}} />
          </div>
        </Specimen>
        <Specimen name="Save bar" note="for forms with a Save button">
          <SaveBar busy={busy} onSave={save} message={msg}>
            <Button variant="ghost" onClick={() => setMsg(null)}>
              Cancel
            </Button>
          </SaveBar>
        </Specimen>
        <Specimen name="Saved pill" note="for forms that save on their own">
          <div className={row}>
            <Button onClick={flashSaved}>Show the pill</Button>
          </div>
        </Specimen>
        <Specimen name="Toast" note="a warning that waits to be read">
          <div className={row}>
            <Button onClick={() => setToast(true)}>Show the toast</Button>
          </div>
        </Specimen>
        <Specimen name="Removable chip" note="the editor's tags">
          <div className={row}>
            {chips.map((c) => (
              <RemovableChip key={c} onRemove={() => setChips((x) => x.filter((y) => y !== c))} removeLabel={`Remove ${c}`}>
                {c}
              </RemovableChip>
            ))}
            {chips.length === 0 ? (
              <TextButton size="sm" onClick={() => setChips(CHIPS)}>
                Bring them back
              </TextButton>
            ) : null}
          </div>
        </Specimen>
      </Board>
      <FormCard title="Form card" sub="FormCard + FormGrid: a titled form section, two columns that fold to one">
        <FormGrid>
          <Field label="First name">
            <Input placeholder="Sokha" />
          </Field>
          <Field label="Last name">
            <Input placeholder="Chan" />
          </Field>
        </FormGrid>
      </FormCard>
      <SavedPill visible={saved} />
      {toast ? <Toast onDismiss={() => setToast(false)}>Add a title before publishing. (Demo, nothing was sent.)</Toast> : null}
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Menus & tabs
 * -------------------------------------------------------------------------- */

const CATEGORY_OPTIONS = [
  { value: "1", label: "News" },
  { value: "2", label: "Entertainment" },
  { value: "3", label: "Movie", depth: 1 },
  { value: "4", label: "Music", depth: 1 },
  { value: "5", label: "Lifestyle" },
  { value: "6", label: "Sport" },
];

const DATE_PRESETS = [
  { value: "", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

type MenuKey = "dropdown" | "link" | "filter" | "date" | null;

function MenusSection() {
  const [period, setPeriod] = useState<"7" | "30" | "90">("7");
  const [theme, setTheme] = useState<"a" | "b" | "c">("a");
  const [tab, setTab] = useState<"articles" | "categories" | "tags">("articles");
  const [open, setOpen] = useState<MenuKey>(null);
  const [status, setStatus] = useState("draft");
  const [category, setCategory] = useState("");
  const [datePreset, setDatePreset] = useState("");
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [custom, setCustom] = useState<DateRange | null>(null);
  const [popAnchor, setPopAnchor] = useState<DOMRect | null>(null);
  const [popPick, setPopPick] = useState("Newest first");

  const toggle = (k: Exclude<MenuKey, null>) => setOpen((o) => (o === k ? null : k));
  const close = () => setOpen(null);

  const statusOptions = [
    { value: "draft", label: "Draft" },
    { value: "pending", label: "In review" },
    { value: "publish", label: "Published" },
  ];
  const datePresetLabel = DATE_PRESETS.find((p) => p.value === datePreset && p.value)?.label ?? null;

  return (
    <Section id="menus" title="Menus & tabs" count="Segmented · section tabs · Dropdown · FilterMenu · DateFilter · Popover · Breadcrumb">
      <Board min={340}>
        <Specimen name="Pill switch" note="Segmented, medium">
          <Segmented
            ariaLabel="Period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "7", label: "7 days" },
              { value: "30", label: "30 days" },
              { value: "90", label: "90 days" },
            ]}
          />
        </Specimen>
        <Specimen name="Pill switch, small" note="Segmented sm">
          <Segmented
            ariaLabel="Demo"
            size="sm"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "a", label: "Grid" },
              { value: "b", label: "List" },
              { value: "c", label: "Calendar" },
            ]}
          />
        </Specimen>
        <Specimen name="Section tabs" note="the header switch (Articles · Categories · Tags)">
          <div className={segTrack} role="group" aria-label="Section">
            <SegThumb active={tab} />
            {(["articles", "categories", "tags"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
                className={cx(segButton, css({ height: "32px", padding: "0 14px", fontSize: "14px" }))}
                style={tab === t ? { color: ac.text } : undefined}
              >
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </Specimen>
        <Specimen name="Custom date range" note="the dashboard's Custom pill">
          <div className={segTrack}>
            <SegThumb active={custom ? "custom" : null} />
            <DateRangeControl value={custom} onApply={setCustom} />
          </div>
          {custom ? (
            <span className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
              Picked: {fmtRange(custom)}
            </span>
          ) : null}
        </Specimen>
        <Specimen name="Dropdown" note="the boxed select">
          <div className={row}>
            <Dropdown
              label={statusOptions.find((o) => o.value === status)?.label ?? "Status"}
              hasValue
              open={open === "dropdown"}
              onToggle={() => toggle("dropdown")}
              onClose={close}
              options={statusOptions}
              selected={status}
              onSelect={(v) => {
                setStatus(v);
                close();
              }}
            />
          </div>
        </Specimen>
        <Specimen name="Dropdown, link" note="a value in a label-left row">
          <div className={css({ display: "flex", justifyContent: "space-between", alignItems: "center", maxWidth: "280px", fontSize: "14px" })}>
            <span style={{ color: ac.sub }}>Status</span>
            <Dropdown
              label={statusOptions.find((o) => o.value === status)?.label ?? "Status"}
              variant="link"
              align="right"
              open={open === "link"}
              onToggle={() => toggle("link")}
              onClose={close}
              options={statusOptions}
              selected={status}
              onSelect={(v) => {
                setStatus(v);
                close();
              }}
            />
          </div>
        </Specimen>
        <Specimen name="Filter menu" note="searchable list, a chip with × once picked">
          <div className={row}>
            <FilterMenu
              icon="list"
              label="Category"
              options={CATEGORY_OPTIONS}
              value={category}
              onSelect={(v) => {
                setCategory(v);
                close();
              }}
              open={open === "filter"}
              onToggle={() => toggle("filter")}
              onClose={close}
              searchPlaceholder="Search categories"
              noMatch="No category matches"
            />
          </div>
        </Specimen>
        <Specimen name="Date filter" note="presets, or From / To">
          <div className={row}>
            <DateFilter
              presets={DATE_PRESETS}
              preset={datePreset}
              range={dateRange}
              chipLabel={dateRange ? fmtRange(dateRange) : datePresetLabel}
              onPreset={(v) => {
                setDatePreset(v);
                setDateRange(null);
                close();
              }}
              onRange={(r) => {
                setDateRange(r);
                setDatePreset("");
                close();
              }}
              open={open === "date"}
              onToggle={() => toggle("date")}
              onClose={close}
            />
          </div>
        </Specimen>
        <Specimen name="Popover" note="the shell every small menu uses">
          <div className={row}>
            <Button
              iconRight="chevronDown"
              aria-expanded={popAnchor !== null}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setPopAnchor((a) => (a ? null : r));
              }}
            >
              {popPick}
            </Button>
          </div>
          {popAnchor ? (
            <Popover anchor={popAnchor} width={220} onClose={() => setPopAnchor(null)} ariaLabel="Sort">
              <div className={popHeadClass}>Sort by</div>
              <div className={css({ display: "grid", padding: "0 6px 6px" })}>
                {["Newest first", "Oldest first", "Most viewed"].map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={optionClass}
                    style={o === popPick ? { fontWeight: 600 } : undefined}
                    onClick={() => {
                      setPopPick(o);
                      setPopAnchor(null);
                    }}
                  >
                    <span className={css({ flex: 1 })}>{o}</span>
                    {o === popPick ? <Icon name="check" size={15} strokeWidth={2.2} style={{ color: ac.accentText }} /> : null}
                  </button>
                ))}
              </div>
            </Popover>
          ) : null}
        </Specimen>
        <Specimen name="Breadcrumb">
          <Breadcrumb trail={[{ label: "Programs", href: "#menus" }, { label: "Season 2", href: "#menus" }, { label: "Episode 4" }]} />
        </Specimen>
      </Board>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Status
 * -------------------------------------------------------------------------- */

const STATUSES: Status[] = ["Published", "Scheduled", "Pending", "Draft", "Private"];
const BADGE_TONES: BadgeTone[] = ["neutral", "good", "warn", "danger", "data"];
const TILE_TONES: { tone: TileTone; icon: IconName }[] = [
  { tone: "neutral", icon: "articles" },
  { tone: "good", icon: "check" },
  { tone: "warn", icon: "clock" },
  { tone: "accent", icon: "bolt" },
  { tone: "danger", icon: "trash" },
];

function StatusSection() {
  return (
    <Section id="status" title="Status" count="StatusPill · Badge · IconTile · Delta · ShareRule">
      <Board min={340}>
        <Specimen name="Status pill" note="the word always shows, colour only helps">
          <div className={row}>
            {STATUSES.map((s) => (
              <StatusPill key={s} status={s} label={s === "Pending" ? "In review" : undefined} />
            ))}
          </div>
        </Specimen>
        <Specimen name="Badge" note="five tones, icon optional">
          <div className={row}>
            {BADGE_TONES.map((t) => (
              <Badge key={t} tone={t}>
                {t[0].toUpperCase() + t.slice(1)}
              </Badge>
            ))}
            <Badge tone="warn" icon="clock">
              Missed schedule
            </Badge>
          </div>
        </Specimen>
        <Specimen name="Icon tile" note="small, medium, large; only where the icon means something">
          <div className={css({ display: "grid", gap: "10px" })}>
            {(["sm", "md", "lg"] as const).map((size) => (
              <div key={size} className={row}>
                {TILE_TONES.map((t) => (
                  <IconTile key={t.tone} icon={t.icon} tone={t.tone} size={size} />
                ))}
              </div>
            ))}
          </div>
        </Specimen>
        <Specimen name="Change vs before" note="Delta, from the dashboard">
          <div className={css({ display: "grid", gap: "6px" })}>
            <Delta current={1240} previous={980} label="vs last week" />
            <Delta current={760} previous={980} label="vs last week" />
            <Delta current={980} previous={980} label="vs last week" />
            <Delta current={null} previous={null} label="vs last week" />
          </div>
        </Specimen>
        <Specimen name="Share rule" note="the thin bar under a ranked title">
          <div className={css({ display: "grid", gap: "10px", maxWidth: "280px" })}>
            <ShareRule value={100} max={100} />
            <ShareRule value={62} max={100} />
            <ShareRule value={25} max={100} />
          </div>
        </Specimen>
      </Board>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Containers
 * -------------------------------------------------------------------------- */

function ContainersSection() {
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [confirm, setConfirm] = useState<"danger" | "default" | null>(null);

  return (
    <Section id="containers" title="Containers" count="Surface · CardHeader · GroupHeading · EmptyState · Dialog · ConfirmDialog · Drawer">
      <div className={css({ display: "grid", gap: "20px", gridTemplateColumns: "repeat(auto-fill, minmax(min(320px, 100%), 1fr))" })}>
        <Surface>
          <CardHeader title="Card" sub="Surface + CardHeader, for cards you work inside" actions={<IconButton name="maximize" label="Expand" size="sm" />} />
          <div className={css({ padding: "0 24px 24px", fontSize: "14px" })} style={{ color: ac.sub }}>
            White, radius 16, floats on the gray ground by its shadow.
          </div>
        </Surface>
        <Surface hover>
          <CardHeader title="Card you click" sub="Surface hover: lifts under a mouse" />
          <div className={css({ padding: "0 24px 24px", fontSize: "14px" })} style={{ color: ac.sub }}>
            Point at this card.
          </div>
        </Surface>
      </div>
      <Board min={340}>
        <Specimen name="Group heading" note="over a group of cards or rows">
          <div className={css({ display: "grid", gap: "16px" })}>
            <GroupHeading title="November 2026" count="24 articles" />
            <GroupHeading title="Entertainment" count="8" />
          </div>
        </Specimen>
        <Specimen name="Dialogs" note="click to open">
          <div className={row}>
            <Button onClick={() => setDialog(true)}>Edit dialog</Button>
            <Button onClick={() => setDrawer(true)}>Side drawer</Button>
            <Button onClick={() => setConfirm("default")}>Confirm</Button>
            <Button variant="danger" onClick={() => setConfirm("danger")}>
              Unpublish confirm
            </Button>
          </div>
        </Specimen>
      </Board>
      <Surface>
        <EmptyState
          icon="articles"
          title="No articles match"
          body="Try another category or clear the date filter."
          action={<Button>Clear filters</Button>}
        />
      </Surface>

      {dialog ? (
        <Dialog
          title="Edit program"
          sub="Morning Show"
          badge={<StatusPill status="Published" />}
          onClose={() => setDialog(false)}
          width={640}
          footer={
            <>
              <DeleteButton label="Move to trash…" armedLabel="Click again to move to trash" onConfirm={() => setDialog(false)} />
              <span className={css({ flex: 1 })} />
              <Button variant="ghost" onClick={() => setDialog(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => setDialog(false)}>
                Save changes
              </Button>
            </>
          }
        >
          <div className={css({ display: "grid", gap: "16px" })}>
            <Field label="Name" required>
              <Input defaultValue="Morning Show" />
            </Field>
            <Field label="About">
              <Textarea rows={3} defaultValue="A daily look at what's new." />
            </Field>
          </div>
        </Dialog>
      ) : null}

      {drawer ? (
        <Drawer
          title="Menu item"
          sub="Drawer: slides in from the right edge"
          onClose={() => setDrawer(false)}
          footer={
            <div className={css({ display: "flex", justifyContent: "flex-end", gap: "8px", width: "100%" })}>
              <Button variant="ghost" onClick={() => setDrawer(false)}>
                Close
              </Button>
            </div>
          }
        >
          <Field label="Label">
            <Input defaultValue="Morning Show" />
          </Field>
        </Drawer>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm === "danger" ? "Take this program off the site?" : "Ready to publish?"}
          confirmLabel={confirm === "danger" ? "Unpublish" : "Publish"}
          tone={confirm}
          onConfirm={() => setConfirm(null)}
          onCancel={() => setConfirm(null)}
        >
          {confirm === "danger" ? "Its page comes down until you publish it again. (Demo: nothing happens.) Deletes never use this box: they use the two-step button." : undefined}
        </ConfirmDialog>
      ) : null}
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * On a picture
 * -------------------------------------------------------------------------- */

// A stand-in "photo" for the demos: two colours, no network.
const DEMO_PHOTO = "linear-gradient(135deg, #2f4f7a 0%, #8a2a46 60%, #e0a050 100%)";
const DEMO_IMG =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f4f7a"/><stop offset=".6" stop-color="#8a2a46"/><stop offset="1" stop-color="#e0a050"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/></svg>',
  );

function PictureSection() {
  const [viewing, setViewing] = useState(false);
  const [picked, setPicked] = useState(true);

  return (
    <Section id="picture" title="On a picture" count="PictureButton · pictureButtonClass · PictureLabel · picture slot · AddTile · fading frosted bar · Lightbox">
      <Board min={260}>
        <Specimen name="Round buttons" note="dark on a photo, glass on the dark viewer">
          <div className={css({ display: "flex", alignItems: "center", gap: "10px", padding: "16px", borderRadius: "12px" })} style={{ background: DEMO_PHOTO }}>
            <PictureButton name="maximize" label="Full screen" />
            <PictureButton name="pencil" label="Edit" size="md" />
            <PictureButton name="x" label="Close" tone="glass" size="lg" />
          </div>
        </Specimen>
        <Specimen name="Pills" note="white on any poster, glass on a dark card">
          <div className={css({ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", padding: "16px", borderRadius: "12px" })} style={{ background: DEMO_PHOTO }}>
            <button type="button" className={pictureButtonClass("white")}>
              <Icon name="plus" size={13} strokeWidth={2.4} />
              Episode
            </button>
            <button type="button" className={pictureButtonClass("glass")}>
              View on site
              <Icon name="external" size={14} strokeWidth={2} />
            </button>
          </div>
        </Specimen>
        <Specimen name="Labels" note="not clickable: status, play mark, corner tags">
          <div className={css({ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", padding: "16px", borderRadius: "12px" })} style={{ background: DEMO_PHOTO }}>
            <PictureLabel>Draft</PictureLabel>
            <PictureLabel icon="play" />
            <PictureLabel compact>E4</PictureLabel>
            <PictureLabel compact>24:10</PictureLabel>
          </div>
        </Specimen>
        <Specimen name="Picture slot" note="point at it for Replace; click to swap">
          <button
            type="button"
            onClick={() => setPicked((v) => !v)}
            aria-label={picked ? "Replace the picture" : "Choose a picture"}
            className={pictureSlotClass}
            style={{ width: "100%", aspectRatio: "16 / 9", background: picked ? ac.surface3 : ac.fill }}
          >
            {picked ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- a local demo picture */}
                <img src={DEMO_IMG} alt="" />
                <ReplaceStrip />
              </>
            ) : (
              <PictureSlotEmpty hint="1280 × 720" />
            )}
          </button>
        </Specimen>
        <Specimen name="Add tile" note="the last cell of a picture grid">
          <div className={css({ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px", borderRadius: "12px", overflow: "hidden" })}>
            <div style={{ aspectRatio: "1 / 1", background: DEMO_PHOTO }} />
            <AddTile icon="upload" label="Upload" onClick={() => {}} className={css({ aspectRatio: "1 / 1" })} />
          </div>
        </Specimen>
        <Specimen name="Frosted bar + viewer" note="click the picture">
          <button
            type="button"
            onClick={() => setViewing(true)}
            aria-label="Open the picture full screen"
            className={css({ position: "relative", display: "block", width: "100%", aspectRatio: "16 / 9", padding: 0, border: 0, borderRadius: "12px", overflow: "hidden", cursor: "zoom-in", textAlign: "left" })}
            style={{ background: DEMO_PHOTO }}
          >
            <FrostedBar className={css({ padding: "44px 14px 12px", fontSize: "14px", fontWeight: 600 })}>
              <span>Morning Show</span>
            </FrostedBar>
          </button>
        </Specimen>
      </Board>
      {viewing ? <Lightbox src={DEMO_IMG} caption="Demo picture · 1600 × 900" onClose={() => setViewing(false)} /> : null}
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Data
 * -------------------------------------------------------------------------- */

const ROWS: { id: number; title: string; author: string; status: Status; views: string }[] = [
  { id: 1, title: "កម្មវិធីថ្មី Season 2 ចាប់ផ្តើមថ្ងៃនេះ", author: "Sokha", status: "Published", views: "12,480" },
  { id: 2, title: "Concert night in Phnom Penh", author: "Dara", status: "Scheduled", views: "—" },
  { id: 3, title: "Behind the scenes: episode 4", author: "Vanna", status: "Pending", views: "—" },
  { id: 4, title: "Five films to watch this weekend", author: "Sokha", status: "Draft", views: "—" },
];

function DataSection() {
  const [picked, setPicked] = useState<number[]>([2]);
  const all = picked.length === ROWS.length;
  const some = picked.length > 0 && !all;

  return (
    <Section id="data" title="Data" count="Table · Th · Td · Tr · TableFooter · skeletons">
      <Surface>
        <CardHeader title="Table" sub="Tick a row to see the selected state" />
        <Table>
          <thead>
            <tr>
              <Th width="44px">
                <Checkbox label="Select all" checked={all} indeterminate={some} onChange={(v) => setPicked(v ? ROWS.map((r) => r.id) : [])} />
              </Th>
              <Th>Title</Th>
              <Th>Author</Th>
              <Th>Status</Th>
              <Th align="right">Views</Th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => {
              const on = picked.includes(r.id);
              return (
                <Tr key={r.id} selected={on}>
                  <Td>
                    <Checkbox
                      label={`Select ${r.title}`}
                      checked={on}
                      onChange={(v) => setPicked((p) => (v ? [...p, r.id] : p.filter((x) => x !== r.id)))}
                    />
                  </Td>
                  <Td>
                    <span className={css({ fontWeight: 500 })}>{r.title}</span>
                  </Td>
                  <Td style={{ color: ac.sub }}>{r.author}</Td>
                  <Td>
                    <StatusPill status={r.status} label={r.status === "Pending" ? "In review" : undefined} />
                  </Td>
                  <Td align="right" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {r.views}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
        <TableFooter>
          <span>4 articles</span>
          <div className={row}>
            <IconButton name="back" label="Previous page" size="sm" disabled />
            <span>Page 1 of 1</span>
            <IconButton name="arrowRight" label="Next page" size="sm" disabled />
          </div>
        </TableFooter>
      </Surface>
      <Board min={340}>
        <Specimen name="Loading bars" note="Bar, pulsing while data loads">
          <SkeletonKeyframes />
          <div className={css({ display: "grid", gap: "10px" })}>
            <Bar w="70%" h={14} />
            <Bar w="90%" h={14} />
            <Bar w="45%" h={14} />
          </div>
        </Specimen>
        <Specimen name="Picture placeholder" note="SkelTile, where there is no image">
          <SkelTile radius="12px" style={{ height: 96, color: ac.muted }}>
            <Icon name="media" size={22} />
          </SkelTile>
        </Specimen>
      </Board>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * Brand & icons
 * -------------------------------------------------------------------------- */

const ICON_NAMES = Object.keys(ICONS) as IconName[];

function BrandSection() {
  return (
    <Section id="brand" title="Brand & icons" count={`${ICON_NAMES.length} icons`}>
      <Board min={260}>
        <Specimen name="Sidebar lockup" note="BrandLockup stacked">
          <BrandLockup stacked caption="Admin dashboard" />
        </Specimen>
        <Specimen name="Sign-in lockup" note="BrandLockup lg">
          <BrandLockup size="lg" />
        </Specimen>
        <Specimen name="Lockup" note="BrandLockup md">
          <BrandLockup />
        </Specimen>
        <Specimen name="Mark" note="BrandMark, the AMS letters">
          <div className={row}>
            <BrandMark height={28} />
            <BrandMark height={16} />
          </div>
        </Specimen>
        <Specimen name="Time of day" note="the dashboard's greeting icon">
          <div className={row} style={{ color: ac.sub }}>
            <TimeOfDayIcon minutes={6 * 60} size={22} />
            <TimeOfDayIcon minutes={12 * 60} size={22} />
            <TimeOfDayIcon minutes={21 * 60} size={22} />
          </div>
        </Specimen>
        <Specimen name="Theme switch" note="ThemeControl, both shapes">
          <div className={css({ display: "flex", alignItems: "flex-start", gap: "20px" })}>
            <div className={css({ width: "240px", maxWidth: "100%" })}>
              <ThemeControl />
            </div>
            <ThemeControl vertical />
          </div>
        </Specimen>
      </Board>
      <Surface>
        <CardHeader title="Icons" sub="Line icons on a 24px grid (icons.tsx)" />
        <div className={css({ display: "grid", gap: "4px", padding: "0 16px 20px", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))" })}>
          {ICON_NAMES.map((n) => (
            <div
              key={n}
              className={css({ display: "grid", justifyItems: "center", gap: "8px", padding: "14px 6px 10px", borderRadius: "12px", textAlign: "center", _pointerHover: { background: "var(--colors-admin-fill)" } })}
            >
              <Icon name={n} size={22} strokeWidth={1.8} style={{ color: ac.text }} />
              <span className={css({ fontSize: "12px", wordBreak: "break-word" })} style={{ color: ac.muted }}>
                {n}
              </span>
            </div>
          ))}
        </div>
      </Surface>
    </Section>
  );
}

/* -------------------------------------------------------------------------- *
 * The page
 * -------------------------------------------------------------------------- */

export default function ComponentLibrary() {
  return (
    <div>
      <PageHeader
        title="Component library"
        sub="Every shared building block, live. Nothing here saves."
        actions={
          <div className={css({ width: "260px", maxWidth: "100%" })}>
            <ThemeControl />
          </div>
        }
      />
      <nav aria-label="Sections" className={css({ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "28px" })}>
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className={buttonClass("secondary", "sm")}>
            {s.label}
          </a>
        ))}
      </nav>
      <div className={css({ display: "grid", gap: "40px", paddingBottom: "48px" })}>
        <ColoursSection />
        <TypographySection />
        <ButtonsSection />
        <FormsSection />
        <MenusSection />
        <StatusSection />
        <ContainersSection />
        <PictureSection />
        <DataSection />
        <BrandSection />
      </div>
    </div>
  );
}
