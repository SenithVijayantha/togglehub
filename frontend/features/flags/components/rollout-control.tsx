import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { percentage, type Configuration } from "../model";

export function RolloutVisualization({
  value,
  enabled,
}: {
  value: number;
  enabled: boolean;
}) {

  return (
    <div className="grid gap-2">
      <Progress value={value} aria-label="Configured rollout" />
      <p className="text-xs text-muted-foreground">
        {!enabled
          ? "Disabled. Nobody receives this feature. The configured rollout is retained."
          : value === 0
            ? "Nobody receives this feature."
            : value === 100
              ? "All eligible users receive this feature."
              : "Approximately " +
                value +
                "% of eligible users receive this feature."}
      </p>
    </div>
  );
}

export function RolloutControl({
  config,
  title,
  close,
  save,
  pending,
}: {
  config: Configuration;
  title: string;
  close: () => void;
  save: (value: number) => void;
  pending: boolean;
}) {
  const [baseline, setBaseline] = useState(config.updatedAt);
  const [draft, setDraft] = useState(String(config.rolloutPercentage));
  const value = percentage(draft),
    id = useId();
  const stale = baseline !== config.updatedAt;
  
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        showCloseButton={!pending}
      >
        <DialogTitle className="break-words">Rollout for {title}</DialogTitle>
        <Label htmlFor={id}>Configured rollout (%)</Label>
        <Input
          id={id}
          type="number"
          min={0}
          max={100}
          step={1}
          value={draft}
          aria-invalid={value === null}
          onChange={(e) => setDraft(e.target.value)}
        />
        {value === null && (
          <p role="alert">Enter a whole percentage from 0 to 100.</p>
        )}
        <Slider
          aria-label="Rollout percentage"
          value={[value ?? config.rolloutPercentage]}
          onValueChange={(v) => setDraft(String(Array.isArray(v) ? v[0] : v))}
        />
        <div className="flex flex-wrap gap-1">
          {[0, 10, 25, 50, 75, 100].map((n) => (
            <Button
              key={n}
              variant="outline"
              size="sm"
              aria-pressed={value === n}
              onClick={() => setDraft(String(n))}
            >
              {n}%
            </Button>
          ))}
        </div>
        {value !== null && (
          <RolloutVisualization value={value} enabled={config.enabled} />
        )}
        <p className="text-xs text-muted-foreground">
          For partial rollouts, the evaluation service uses the flag ID and a
          stable user identifier to assign the same bucket on each evaluation.
          It stores no individual assignments. The percentage is a target, and
          actual exposure may vary. Requests without an identifier are excluded
          from partial rollouts.
        </p>
        {stale ? (
          <div role="alert">
            This configuration changed while you were editing.{" "}
            <Button
              variant="outline"
              onClick={() => {
                setBaseline(config.updatedAt);
                setDraft(String(config.rolloutPercentage));
              }}
            >
              Load latest values
            </Button>
          </div>
        ) : (
          value !== config.rolloutPercentage && (
            <p className="text-xs">Unsaved changes</p>
          )
        )}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={
              pending ||
              stale ||
              value === null ||
              value === config.rolloutPercentage
            }
            onClick={() => {
              if (value !== null) save(value);
            }}
          >
            Save rollout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
