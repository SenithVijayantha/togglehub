"use client";
import { useState, useRef } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import type { Flag } from "../model";
import { useFlagMutation } from "../queries";
import { FlagFormDialog } from "./flag-form-dialog";

export function FlagActions({
  flag,
  onDeleted,
}: {
  flag: Flag;
  onDeleted?: () => void;
}) {
  const [action, setAction] = useState<"edit" | "delete" | null>(null);
  const mutation = useFlagMutation(flag.projectId),
    lock = useRef(false);

  async function remove() {
    if (lock.current) return;
    lock.current = true;
    try {
      await mutation.mutateAsync({ kind: "delete", id: flag.id });
      toast.add({ title: "Feature flag deleted" });
      setAction(null);
      onDeleted?.();
    } catch (error) {
      toast.add({
        title: error instanceof Error ? error.message : "Deletion failed",
        type: "error",
      });
    } finally {
      lock.current = false;
    }
  }

  return (
    <div className="flex gap-1">
      <Button
        size="icon"
        variant="ghost"
        aria-label={"Edit " + flag.name}
        onClick={() => setAction("edit")}
      >
        <Pencil />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label={"Delete " + flag.name}
        onClick={() => setAction("delete")}
      >
        <Trash2 />
      </Button>
      {action === "edit" && (
        <FlagFormDialog
          projectId={flag.projectId}
          flag={flag}
          close={() => setAction(null)}
        />
      )}
      {action === "delete" && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !lock.current) setAction(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogTitle className="break-all">
              Delete {flag.name}?
            </AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              Deleting <code>{flag.key}</code> permanently removes the flag and
              its configurations across every environment in this project.
              Historical evaluations retain their snapshots.
            </AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={mutation.isPending}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={mutation.isPending}
                onClick={remove}
              >
                {mutation.isPending ? "Deleting…" : "Delete flag"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
