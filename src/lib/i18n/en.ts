// The dashboard's English phrasebook, assembled from one file per area
// (parts/*.ts) so different screens can be translated without touching the
// same file. Every part's Khmer must carry the same keys as its English (a
// missing one fails the build). `{name}` marks a value filled in at use.
// Wording follows the approved glossary: see parts/common.ts.

import * as common from "./parts/common";
import * as shell from "./parts/shell";
import * as core from "./parts/core";
import * as dashboard from "./parts/dashboard";
import * as articles from "./parts/articles";
import * as programs from "./parts/programs";

export const en = {
  ...common.en,
  ...shell.en,
  ...core.en,
  ...dashboard.en,
  ...articles.en,
  ...programs.en,
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
