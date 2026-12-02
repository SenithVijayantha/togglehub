import { useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import {
  environmentKind,
  type Environment,
} from "@/features/environments/model";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import type { KeyMetadata } from "../model";
import { useRevokeKey } from "../queries";

export function RevokeDialog({
  row,
  environment,
  close,
}: {
  row: KeyMetadata;
  environment: Environment;
  close: () => void;
}) {
  const mutation = useRevokeKey();
  const lock = useRef(false);
  const [name, setName] = useState("");
  const production = environmentKind(environment.key) === "production";
  const allowed =
    row.environmentId === environment.id && (!production || name === row.name);

  async function revoke() {
    if (!allowed || lock.current) return;
    lock.current = true;

    try {
      await mutation.mutateAsync({
        id: row.id,
        environmentId: row.environmentId,
        projectId: environment.projectId,
      });
      toast.add({ title: "API key revoked" });
      close();
    } catch {
      toast.add({ title: "Could not confirm revocation", type: "error" });
    } finally {
      lock.current = false;
    }
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !lock.current) close();
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle className="break-all">
          Revoke {row.name}?
        </AlertDialogTitle>
        <EnvironmentBadge value={environment.key} />
        <code className="break-all">{row.keyPrefix}…</code>
        <AlertDialogDescription>
          Applications using this key will lose access to the evaluation API in{" "}
          {environment.name}. Revocation is permanent.
        </AlertDialogDescription>
        {production && (
          <>
            <Label htmlFor="confirm-key">
              Type the key name to confirm production revocation
            </Label>
            <Input
              id="confirm-key"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </>
        )}
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={!allowed || mutation.isPending}
            onClick={revoke}
          >
            {mutation.isPending ? "Revoking…" : "Revoke API key"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
