"use client";
import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/error-state";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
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
    remove = useDeleteProject(),
    busy = useRef(false);
  const [confirm, setConfirm] = useState("");
  if (operation.kind === "delete") {
    return (
      <AlertDialog
        open
        onOpenChange={(open) => {
          if (!open && !busy.current) close();
        }}
      >
        <AlertDialogContent className="max-h-[90dvh] w-[92vw] overflow-y-auto p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-semibold">
              Delete project
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the project and its environments. Feature
              flags, API keys, or evaluation history block deletion.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (confirm !== operation.project.name || busy.current) return;
              busy.current = true;
              try {
                await remove.mutateAsync(operation.project.id);
                toast.add({ title: "Project deleted" });
                close();
                onDeleted?.(operation.project.id);
              } catch {
                /* The mutation exposes the backend error below. */
              } finally {
                busy.current = false;
              }
            }}
          >
            <Field>
              <FieldLabel className="break-all" htmlFor="confirm-project">
                Type “{operation.project.name}” to confirm
              </FieldLabel>
              <Input
                id="confirm-project"
                className="h-9"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {remove.error && <ErrorState message={remove.error.message} />}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={remove.isPending}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                type="submit"
                variant="destructive"
                disabled={
                  confirm !== operation.project.name || remove.isPending
                }
              >
                {remove.isPending ? "Deleting…" : "Delete project"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {operation.kind === "edit" ? "Edit project" : "Create project"}
          </DialogTitle>
        </DialogHeader>
        <ProjectForm
          project={operation.kind === "edit" ? operation.project : undefined}
          onCancel={close}
          onSaved={(p) => {
            close();
            if (operation.kind === "create") router.push("/projects/" + p.id);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
