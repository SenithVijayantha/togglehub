"use client";
import { useId, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { environmentKind, type Environment } from "../model";
import { useEnvironmentMutation } from "../queries";
import { EnvironmentBadge } from "./environment-badge";

export function DeleteEnvironmentDialog({
  environment,
  close,
}: {
  environment: Environment;
  close: () => void;
}) {
  const mutation = useEnvironmentMutation(environment.projectId);
  const [confirmation, setConfirmation] = useState("");
  const id = useId();
  const submitting = useRef(false);
  const production = environmentKind(environment.key) === "production";
  const allowed =
    !production ||
    confirmation === environment.key ||
    confirmation === environment.name;

  async function remove() {
    if (!allowed || submitting.current) return;
    submitting.current = true;
    try {
      await mutation.mutateAsync({ kind: "delete", id: environment.id });
      toast.add({ title: "Environment deleted" });
      close();
    } catch (error) {
      toast.add({
        title: error instanceof Error ? error.message : "Deletion failed",
        type: "error",
      });
    } finally {
      submitting.current = false;
    }
  }
  
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting.current) close();
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle className="break-all">
          Delete {environment.name}?
        </AlertDialogTitle>
        <EnvironmentBadge value={environment.key} />
        <AlertDialogDescription>
          This permanently deletes the environment. Deletion is blocked while it
          has feature flag configurations or API keys.
        </AlertDialogDescription>
        {production && (
          <>
            <Label htmlFor={id}>
              Type the environment name or key to confirm.
            </Label>
            <Input
              id={id}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </>
        )}
        {mutation.error && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error.message}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={!allowed || mutation.isPending}
            onClick={remove}
          >
            {mutation.isPending ? "Deleting…" : "Delete environment"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
