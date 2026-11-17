"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { DeleteButton } from "../ui";
import { startLegacyRefresh } from "../LegacySiteChip";
import { useProgramEdit } from "./ProgramEditContext";
import { trashProgramAction } from "@/lib/admin/program-actions";
import { adminKeys, type ProgramsPayload } from "@/lib/admin/queries";
import { useT } from "../i18n";

/** "Move to trash…" at the foot of the program's edit dialog: the two-step
 *  DeleteButton (2026-11-12, the standard for every delete). First click arms
 *  it, the second trashes; a refusal (an Author role can edit but not delete)
 *  shows beside it. Then the legacy-site purge for a published program, and
 *  back to the list. */
export default function ProgramTrash() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const edit = useProgramEdit();
  const t = useT();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const program = edit?.program;
  if (!program) return null;
  const published = program.status === "publish";

  const doTrash = async () => {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    const res = await trashProgramAction(program.id);
    if (!res.ok) {
      setDeleting(false);
      setError(res.error ?? t("programs.trashFailed"));
      return;
    }
    // A published program leaves its cached page + listings behind on the
    // legacy site (afa 1.17.1 reconstructs the pre-trash URL). Fire-and-forget:
    // the purge survives the navigation below.
    if (published) startLegacyRefresh(program.id);
    // Take it out of the browser's copy of the list NOW: the list paints that
    // copy first and only drops the program when its re-read lands, seconds
    // later (owner, 2026-11-17). Then mark the copy stale so it re-reads.
    queryClient.setQueryData<ProgramsPayload>(adminKeys.programs, (old) =>
      old ? { ...old, items: old.items.filter((p) => p.id !== program.id) } : old,
    );
    await queryClient.invalidateQueries({ queryKey: adminKeys.programs });
    router.push("/admin/programs");
  };

  return (
    <>
      <DeleteButton
        label={t("programs.moveToTrashDots")}
        armedLabel={t("programs.clickToMoveToTrash")}
        busyLabel={t("programs.movingToTrash")}
        busy={deleting}
        onConfirm={() => void doTrash()}
      />
      {error ? (
        <span role="alert" className={css({ fontSize: "12.5px", lineHeight: 1.4, maxWidth: "280px" })} style={{ color: ac.danger }}>
          {error}
        </span>
      ) : null}
    </>
  );
}
