"use client";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KeyStatusBadge } from "@/features/api-keys/components/keys-page";
import { statusOf, type KeyMetadata } from "@/features/api-keys/model";
import type { Environment } from "@/features/environments/model";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import type { PrefixMatch } from "../model";
import { EvaluationEmptyState } from "./evaluation-empty-state";

export function EvaluationKeyStatus({
  environment,
  environments,
  keys,
  loading,
  failed,
  prefix,
  environmentsHref,
  apiKeysHref,
  now,
}: {
  environment: Environment;
  environments: Environment[];
  keys: KeyMetadata[] | undefined;
  loading: boolean;
  failed: boolean;
  prefix: PrefixMatch;
  environmentsHref: string;
  apiKeysHref: string;
  now: number;
}) {
  const environmentName = (id: string) =>
    environments.find((item) => item.id === id)?.name ?? "another environment";
  const active = keys?.filter((key) => statusOf(key, now) === "Active").length ?? 0;

  return (
    <Card className="min-w-0 gap-3 p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <KeyRound className="size-4" />
          API keys in <EnvironmentBadge value={environment.key} />
        </h2>
        <Link className="text-xs underline" href={apiKeysHref}>
          Manage API keys
        </Link>
      </div>
      {failed ? (
        <p className="text-muted-foreground">
          Key metadata could not be loaded. Evaluation still uses the key you supply.
        </p>
      ) : loading || !keys ? (
        <p className="text-muted-foreground">Loading key metadata…</p>
      ) : !keys.length ? (
        <EvaluationEmptyState
          icon={<KeyRound />}
          title="No API keys in this environment"
          description={`Evaluation requests from ${environment.name} need a key created for this environment.`}
          action={{ label: "Create an API key", href: apiKeysHref }}
        />
      ) : (
        <>
          <p className="text-muted-foreground">
            {active} active of {keys.length} listed{keys.length >= 100 ? " (first 100 shown)" : ""}.
            Revoked and expired keys cannot evaluate flags.
          </p>
          {!active && (
            <Alert>
              <AlertTitle>No active API keys</AlertTitle>
              <AlertDescription>
                Every key in this environment is revoked or expired. Create a new key before evaluating.
              </AlertDescription>
            </Alert>
          )}
          <ul className="divide-y rounded-md border">
            {keys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center justify-between gap-2 p-2">
                <span className="min-w-0 break-all font-medium">{key.name}</span>
                <span className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono">
                    {key.keyPrefix}…
                  </Badge>
                  <KeyStatusBadge row={key} now={now} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <PrefixNotice
        prefix={prefix}
        environmentName={environment.name}
        environmentNameOf={environmentName}
        environmentsHref={environmentsHref}
        now={now}
      />
    </Card>
  );
}

function PrefixNotice({
  prefix,
  environmentName,
  environmentNameOf,
  environmentsHref,
  now,
}: {
  prefix: PrefixMatch;
  environmentName: string;
  environmentNameOf: (id: string) => string;
  environmentsHref: string;
  now: number;
}) {
  switch (prefix.status) {
    case "selected":
      return (
        <Alert>
          <AlertTitle>Key prefix matches this environment</AlertTitle>
          <AlertDescription>
            The key starts like {prefix.key.name} in {environmentName}, which is{" "}
            {statusOf(prefix.key, now).toLowerCase()}.
            {statusOf(prefix.key, now) !== "Active" && " Evaluation will be rejected with this key."} This is
            a prefix comparison, not verification; the API decides whether the key is accepted.
          </AlertDescription>
        </Alert>
      );
    case "other":
      return (
        <Alert variant="destructive">
          <AlertTitle>Key prefix belongs to another environment</AlertTitle>
          <AlertDescription>
            The key starts like {prefix.key.name} in {environmentNameOf(prefix.environmentId)}. The API
            evaluates that key&apos;s environment, so these results would not describe {environmentName}.{" "}
            <Link className="underline" href={environmentsHref}>
              Check the project&apos;s environments
            </Link>
            .
          </AlertDescription>
        </Alert>
      );
    case "unlisted":
      return (
        <Alert>
          <AlertTitle>Key prefix not listed in this project</AlertTitle>
          <AlertDescription>
            No key listed in this project starts like this key. It may come from another project, or the
            list may be incomplete beyond the first 100 keys per environment. The API decides whether it is
            accepted.
          </AlertDescription>
        </Alert>
      );
    case "unverifiable":
      return (
        <p className="text-xs text-muted-foreground">
          Some environment key lists could not be loaded, so the key cannot be checked against all of them.
        </p>
      );
    case "loading":
      return <p className="text-xs text-muted-foreground">Checking the key prefix…</p>;
    case "incomplete":
      return (
        <p className="text-xs text-muted-foreground">
          Enter the complete key to compare its prefix with this project&apos;s key list.
        </p>
      );
    default:
      return null;
  }
}
