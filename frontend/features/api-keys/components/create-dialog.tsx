import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api-client";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import {
  environmentKind,
  type Environment,
} from "@/features/environments/model";
import { keyForm, type Issued } from "../model";
import { useCreateKey } from "../queries";
import { CopyButton } from "./copy-button";

export function CreateDialog({
  environment,
  close,
}: {
  environment: Environment;
  close: () => void;
}) {
  const create = useCreateKey();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const parsed = keyForm.safeParse({ name });
    if (!parsed.success) {
      setFieldError("Enter a name between 1 and 100 characters.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setFieldError("");
    try {
      setIssued(
        await create(
          { projectId: environment.projectId, environmentId: environment.id },
          parsed.data.name,
        ),
      );
    } catch (cause) {
      const ambiguous =
        !(cause instanceof ApiError) ||
        cause.kind !== "http" ||
        (cause.status ?? 500) >= 500;
      const message = ambiguous
        ? "Creation could not be confirmed. Check the refreshed list before trying again. If the key exists, revoke it and create a replacement."
        : cause.message;
      if (cause instanceof ApiError && cause.fields?.includes("name"))
        setFieldError(message);
      else setError(message);
      toast.add({ title: "Could not confirm API key creation", type: "error" });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (issued)
    return (
      <Dialog open>
        <DialogContent showCloseButton={false}>
          <DialogTitle className="break-all">
            API key created · {issued.apiKey.name}
          </DialogTitle>
          <EnvironmentBadge value={environment.key} />
          <DialogDescription>
            Copy and store this API key securely. You will not be able to view
            the full key again after closing this dialog or leaving this page.
          </DialogDescription>
          <code className="select-all break-all rounded-md bg-muted p-3">
            {issued.key}
          </code>
          <CopyButton value={issued.key} label="Copy API key" />
          <p className="text-sm">
            Expires:{" "}
            {issued.apiKey.expiresAt
              ? new Date(issued.apiKey.expiresAt).toLocaleDateString()
              : "Never"}
          </p>
          <Label>
            <Checkbox
              checked={saved}
              onCheckedChange={(v) => setSaved(v === true)}
            />
            I have stored this key securely.
          </Label>
          <DialogFooter>
            <Button
              disabled={!saved}
              onClick={() => {
                setIssued(null);
                close();
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !lock.current) close();
      }}
    >
      <DialogContent showCloseButton={!busy}>
        <DialogTitle>Create API key</DialogTitle>
        <EnvironmentBadge value={environment.key} />
        <DialogDescription>
          Create a credential for {environment.name}. The full key appears once.
        </DialogDescription>
        {environmentKind(environment.key) === "production" && (
          <p className="text-sm">
            Store this production key securely and use it only in trusted server
            applications.
          </p>
        )}
        <form onSubmit={submit} className="space-y-4">
          <Label htmlFor="key-name">Key name</Label>
          <Input
            id="key-name"
            value={name}
            maxLength={100}
            disabled={busy}
            aria-invalid={!!fieldError}
            aria-describedby={fieldError ? "key-name-error" : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          {fieldError && (
            <p id="key-name-error" role="alert">
              {fieldError}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create API key"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
