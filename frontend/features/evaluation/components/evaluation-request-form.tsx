"use client";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldLegend, FieldSet, FieldDescription } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import type { Configuration, FlagDetails } from "@/features/flags/model";
import type { Environment } from "@/features/environments/model";
import type { DraftErrors, EvaluationMode } from "../model";
import { EvaluationApiKeyInput } from "./evaluation-api-key-input";
import { EvaluationFlagSelector } from "./evaluation-flag-selector";
import { EvaluationModeSelector } from "./evaluation-mode-selector";
import { EvaluationUserIdentifierInput } from "./evaluation-user-identifier-input";

export interface EvaluationFormValues {
  mode: EvaluationMode;
  flagKey: string | null;
  targetingKey: string;
  apiKey: string;
}

export function EvaluationRequestForm({
  environment,
  flags,
  configuration,
  values,
  errors,
  submitted,
  pending,
  flagsHref,
  apiKeysHref,
  onChange,
  onSubmit,
  onCancel,
}: {
  environment: Environment;
  flags: FlagDetails[];
  configuration?: Configuration;
  values: EvaluationFormValues;
  errors: DraftErrors;
  submitted: boolean;
  pending: boolean;
  flagsHref: string;
  apiKeysHref: string;
  onChange: <K extends keyof EvaluationFormValues>(key: K, value: EvaluationFormValues[K]) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const shown = (field: keyof DraftErrors) => (submitted ? errors[field] : undefined);
  const single = values.mode === "single";

  return (
    <Card className="min-w-0 gap-5 p-5">
      <h2 className="font-semibold">Request configuration</h2>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <EvaluationApiKeyInput
          value={values.apiKey}
          onChange={(value) => onChange("apiKey", value)}
          error={shown("apiKey")}
          environmentName={environment.name}
          manageHref={apiKeysHref}
        />
        <FieldSet>
          <FieldLegend variant="label">Evaluation mode</FieldLegend>
          <EvaluationModeSelector value={values.mode} onChange={(mode) => onChange("mode", mode)} />
        </FieldSet>
        {single ? (
          <EvaluationFlagSelector
            flags={flags}
            value={values.flagKey}
            error={shown("flagKey")}
            configuration={configuration}
            environmentName={environment.name}
            flagsHref={flagsHref}
            onChange={(key) => onChange("flagKey", key)}
          />
        ) : (
          <FieldDescription>
            Requests the complete snapshot for {environment.name}. The same user identifier applies to every
            flag, and the response contains only flag keys and values.
          </FieldDescription>
        )}
        <EvaluationUserIdentifierInput
          value={values.targetingKey}
          onChange={(value) => onChange("targetingKey", value)}
          error={shown("targetingKey")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? <Spinner /> : <Play />}
            {pending ? "Evaluating…" : single ? "Evaluate flag" : "Evaluate all flags"}
          </Button>
          {pending && (
            <Button type="button" variant="outline" onClick={onCancel}>
              <Square />
              Cancel request
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
