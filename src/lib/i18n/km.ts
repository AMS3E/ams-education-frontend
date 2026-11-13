import type { Messages } from "./en";
import * as common from "./parts/common";
import * as shell from "./parts/shell";
import * as core from "./parts/core";
import * as dashboard from "./parts/dashboard";
import * as articles from "./parts/articles";
import * as programs from "./parts/programs";

// The dashboard's Khmer phrasebook: the same parts as en.ts. Numbers stay 0-9;
// dates use Khmer month names (Intl "km-KH").

export const km: Messages = {
  ...common.km,
  ...shell.km,
  ...core.km,
  ...dashboard.km,
  ...articles.km,
  ...programs.km,
};
