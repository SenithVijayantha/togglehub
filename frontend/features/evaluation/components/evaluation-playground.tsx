"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { Card } from "@/components/ui/card";
import { LoadingState } from "@/components/shared/loading-state";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import type { Environment } from "@/features/environments/model";
import { configurationFor, type FlagDetails } from "@/features/flags/model";
import { invalidateEvaluationHistory } from "@/features/evaluation-history/queries";
import { projectKeys } from "@/features/projects/model";
import {
  apiKeyPattern,
  historyLimit,
  matchKeyPrefix,
  validateDraft,
  type EvaluationRecord,
} from "../model";
import { useEvaluationRunner } from "../hooks";
import { useEnvironmentKeyMetadata } from "../queries";
import { EvaluationRequestForm, type EvaluationFormValues } from "./evaluation-request-form";
import { EvaluationKeyStatus } from "./evaluation-key-status";
import { EvaluationResult } from "./evaluation-result";
import { EvaluationErrorState } from "./evaluation-error-state";
import { EvaluationEmptyState } from "./evaluation-empty-state";
import { BatchEvaluationResults } from "./batch-evaluation-results";
import { EvaluationInspector } from "./evaluation-inspector";
import { EvaluationSessionHistory } from "./evaluation-session-history";
import { RolloutTestingGuide } from "./rollout-testing-guide";

/**
 * Holds the playground's temporary state. The parent keys it by environment, so switching environments or
 * projects discards the API key, results, and session history, and aborts any request still in flight.
 */
export function EvaluationPlayground({
  projectId,
  environment,
  environments,
  flags,
}: {
  projectId: string;
  environment: Environment;
  environments: Environment[];
  flags: FlagDetails[];
}) {
  const client = useQueryClient();
  const runner = useEvaluationRunner();
  const keyQueries = useEnvironmentKeyMetadata(environments);
  const [values, setValues] = useState<EvaluationFormValues>({
    mode: "single",
    flagKey: flags[0]?.key ?? null,
    targetingKey: "",
    apiKey: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [history, setHistory] = useState<EvaluationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const completeKey = apiKeyPattern.test(values.apiKey.trim());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // A key pasted after the page loaded may belong to a key created since then. Refresh the metadata once.
  useEffect(() => {
    if (completeKey)
      void client.invalidateQueries({ queryKey: [...projectKeys.scope(projectId), "api-keys"] });
  }, [client, completeKey, projectId]);

  const base = "/projects/" + projectId;
  const apiKeysHref = base + "/api-keys?environment=" + environment.id;
  const flagsHref = base + "/flags?environment=" + environment.id;
  const environmentsHref = base + "/environments";

  const validation = validateDraft({
    ...values,
    availableFlagKeys: flags.map((flag) => flag.key),
  });
  const request = validation.request ?? null;
  const selectedFlag = flags.find((flag) => flag.key === values.flagKey);
  const configuration = selectedFlag ? configurationFor(selectedFlag, environment.id) : undefined;

  const environmentIndex = environments.findIndex((item) => item.id === environment.id);
  const environmentKeys = keyQueries[environmentIndex];
  const prefix = matchKeyPrefix(
    values.apiKey,
    environment.id,
    environments.map((item, index) => ({
      environmentId: item.id,
      keys: keyQueries[index]?.data ?? [],
    })),
    keyQueries.some((query) => query.isLoading),
    keyQueries.every((query) => query.isSuccess),
  );

  const selected = history.find((record) => record.id === selectedId) ?? history[0] ?? null;

  function change<K extends keyof EvaluationFormValues>(key: K, value: EvaluationFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function evaluate() {
    setSubmitted(true);
    if (runner.pending || !validation.request || Object.keys(validation.errors).length) return;
    const record = await runner.run(validation.request, validation.apiKey);
    // Cancelled or unmounted requests return null, so they cannot add stale results.
    if (!record) return;
    const entry = { ...record, keyMatch: prefix.status };
    setHistory((current) => [entry, ...current].slice(0, historyLimit));
    setSelectedId(record.id);
    // The evaluation wrote a history record, so evaluation history and analytics for this project are stale.
    void invalidateEvaluationHistory(client, projectId);
  }

  function clearHistory() {
    setHistory([]);
    setSelectedId(null);
  }

  return (
    <article className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Evaluation playground</h1>
          <p className="text-sm text-muted-foreground">
            Send real evaluation requests and inspect exactly what the API returns.
          </p>
        </div>
        <Card className="max-w-md gap-2 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Dashboard environment</span>
            <EnvironmentBadge value={environment.key} />
            <span className="font-medium">{environment.name}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Dashboard selection is context only. The API key decides which environment is evaluated.{" "}
            <Link className="underline" href={environmentsHref}>
              Manage environments
            </Link>
          </p>
        </Card>
      </header>
      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-label="Evaluation configuration" className="min-w-0 space-y-5">
          <EvaluationRequestForm
            environment={environment}
            flags={flags}
            configuration={configuration}
            values={values}
            errors={validation.errors}
            submitted={submitted}
            pending={runner.pending}
            flagsHref={flagsHref}
            apiKeysHref={apiKeysHref}
            onChange={change}
            onSubmit={() => void evaluate()}
            onCancel={runner.cancel}
          />
          <EvaluationKeyStatus
            environment={environment}
            environments={environments}
            keys={environmentKeys?.data}
            loading={environmentKeys?.isLoading ?? false}
            failed={environmentKeys?.isError ?? false}
            prefix={prefix}
            environmentsHref={environmentsHref}
            apiKeysHref={apiKeysHref}
            now={now}
          />
          <RolloutTestingGuide
            environmentName={environment.name}
            flagKey={values.flagKey}
            configuration={configuration}
            flagsHref={flagsHref}
          />
        </section>
        <section aria-label="Evaluation results" className="min-w-0 space-y-5">
          <ResultPanel
            environmentName={environment.name}
            environmentId={environment.id}
            flags={flags}
            pending={runner.pending}
            pendingLabel={values.mode === "single" ? (values.flagKey ?? "a flag") : "all flags"}
            record={selected}
          />
          <EvaluationInspector
            record={selected}
            plannedRequest={request}
            exampleRequest={request}
          />
          <EvaluationSessionHistory
            history={history}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
            onClear={clearHistory}
          />
        </section>
      </div>
    </article>
  );
}

function ResultPanel({
  environmentName,
  environmentId,
  flags,
  pending,
  pendingLabel,
  record,
}: {
  environmentName: string;
  environmentId: string;
  flags: FlagDetails[];
  pending: boolean;
  pendingLabel: string;
  record: EvaluationRecord | null;
}) {
  if (pending)
    return (
      <Card className="p-5">
        <LoadingState label={`Evaluating ${pendingLabel} in ${environmentName}…`} />
      </Card>
    );
  if (!record)
    return (
      <EvaluationEmptyState
        icon={<FlaskConical />}
        title="No evaluation yet"
        description="Enter a key for this environment, choose a flag or all flags, and evaluate. Results appear here with the exact API response."
      />
    );
  if (record.failure)
    return (
      <EvaluationErrorState
        failure={record.failure}
        httpStatus={record.httpStatus}
        durationMs={record.durationMs}
      />
    );
  if (record.result?.mode === "single") {
    const flagKey = record.request.mode === "single" ? record.request.flagKey : undefined;
    const flag = flags.find((item) => item.key === flagKey);
    return (
      <EvaluationResult
        record={record}
        result={record.result}
        environmentName={environmentName}
        configuration={flag ? configurationFor(flag, environmentId) : undefined}
        keyConfirmed={record.keyMatch === "selected"}
      />
    );
  }
  if (record.result?.mode === "batch")
    return (
      <BatchEvaluationResults
        flags={record.result.flags}
        httpStatus={record.httpStatus}
        durationMs={record.durationMs}
      />
    );
  return null;
}
