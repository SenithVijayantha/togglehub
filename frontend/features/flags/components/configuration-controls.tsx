import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import {
  environmentKind,
  type Environment,
} from "@/features/environments/model";
import { useConfiguration } from "../queries";
import type { Change, Configuration, Flag } from "../model";
import { RolloutControl } from "./rollout-control";

export function ConfigurationControls({
  flag,
  env,
  config,
}: {
  flag: Flag;
  env: Environment;
  config: Configuration;
}) {

  const mutation = useConfiguration(config);
  const [editing, setEditing] = useState(false),
    [proposal, setProposal] = useState<{
      change: Change;
      before: Configuration;
    } | null>(null);
  const title = flag.name + " in " + env.name;

  async function commit(change: Change) {
    try {
      await mutation.save(change);
      toast.add({ title: "Updated " + title });
      setEditing(false);
      setProposal(null);
    } catch (error) {
      toast.add({
        title:
          error instanceof Error
            ? error.message
            : "Configuration update failed",
        type: "error",
      });
      setProposal(null);
    }
  }

  function request(change: Change) {
    if (environmentKind(env.key) === "production") {
      setEditing(false);
      setProposal({ change, before: config });
    } else void commit(change);
  }
  
  const next = proposal?.change;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Switch
          aria-label={"Enable " + title}
          checked={config.enabled}
          disabled={mutation.pending}
          onCheckedChange={(enabled) => request({ enabled })}
        />
        <span className="text-xs">
          {config.enabled ? "Enabled" : "Disabled"}
        </span>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={mutation.pending}
        aria-label={"Edit rollout for " + title}
        onClick={() => setEditing(true)}
      >
        {config.rolloutPercentage}% rollout
      </Button>
      {mutation.pending && (
        <span role="status" className="text-xs">
          Saving…
        </span>
      )}
      {editing && (
        <RolloutControl
          title={title}
          config={config}
          close={() => setEditing(false)}
          pending={mutation.pending}
          save={(rolloutPercentage) => request({ rolloutPercentage })}
        />
      )}
      {proposal && next && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !mutation.pending) setProposal(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogTitle>Confirm production change</AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              {title} (<code>{flag.key}</code>, <code>{env.key}</code>).{" "}
              {next.enabled !== undefined
                ? "Change status from " +
                  (proposal.before.enabled ? "enabled" : "disabled") +
                  " to " +
                  (next.enabled ? "enabled" : "disabled") +
                  " with a configured rollout of " +
                  proposal.before.rolloutPercentage +
                  "%."
                : (next.rolloutPercentage > proposal.before.rolloutPercentage
                    ? "Increase"
                    : "Decrease") +
                  " rollout from " +
                  proposal.before.rolloutPercentage +
                  "% to " +
                  next.rolloutPercentage +
                  "%. " +
                  (proposal.before.enabled
                    ? "This changes the proportion of eligible users who may receive the feature."
                    : "The flag is disabled and stays unavailable until enabled.")}
            </AlertDialogDescription>
            {proposal.before.updatedAt !== config.updatedAt && !mutation.pending && (
              <p role="alert">
                The configuration changed. Cancel and review its current values.
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={mutation.pending}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={
                  mutation.pending || proposal.before.updatedAt !== config.updatedAt
                }
                onClick={() => void commit(next)}
              >
                Confirm change
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
