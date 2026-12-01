"use client";
import { useRef, useState } from "react";
import { Modal } from "@/components/shared/modal";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useNotice } from "@/components/layout/notice";
import { ProjectForm } from "./project-form";
import { useDeleteProject } from "../queries";
import type { Project } from "../model";

export type Operation =
  | { kind: "create" }
  | { kind: "edit" | "delete"; project: Project };

export function ProjectDialog({
  operation,
  close,
  onDeleted,
}: {
  operation: Operation;
  close: () => void;
  onDeleted?: (id: string) => void;
}) {

  const router = useRouter(),
    notify = useNotice(),
    remove = useDeleteProject(),
    busy = useRef(false);
  const [confirm, setConfirm] = useState("");
  const title =
    operation.kind === "create"
      ? "Create project"
      : operation.kind === "edit"
        ? "Edit project"
        : "Delete project";

  return (
    <Modal
      label={title}
      close={() => {
        if (!busy.current) close();
      }}
    >
      <h2 className="mb-5 text-xl font-semibold">{title}</h2>
      {operation.kind === "delete" ? (
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (confirm !== operation.project.name || busy.current) return;
            busy.current = true;
            try {
              await remove.mutateAsync(operation.project.id);
              notify("Project deleted");
              close();
              onDeleted?.(operation.project.id);
            } catch {
              /* The mutation exposes the backend error below. */
            } finally {
              busy.current = false;
            }
          }}
        >
          <p className="text-sm">
            This permanently deletes the project and its environments. Feature
            flags, API keys, or evaluation history block deletion.
          </p>
          <label className="grid gap-2 break-words text-sm">
            Type “{operation.project.name}” to confirm
            <input
              className="border bg-background p-2"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          {remove.error && (
            <p role="alert" className="text-destructive">
              {remove.error.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={remove.isPending}
              onClick={close}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={confirm !== operation.project.name || remove.isPending}
            >
              {remove.isPending ? "Deleting…" : "Delete project"}
            </Button>
          </div>
        </form>
      ) : (
        <ProjectForm
          project={operation.kind === "edit" ? operation.project : undefined}
          onCancel={close}
          onSaved={(p) => {
            close();
            if (operation.kind === "create") router.push("/projects/" + p.id);
          }}
        />
      )}
    </Modal>
  );
}
