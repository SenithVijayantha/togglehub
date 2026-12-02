import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { Configuration } from "@/features/flags/model";
import { rolloutLabel } from "../model";

/**
 * Explains how the backend assigns users to rollouts (see backend rollout.ts). The playground performs no bucketing itself.
 */
export function RolloutTestingGuide({
  environmentName,
  flagKey,
  configuration,
  flagsHref,
}: {
  environmentName: string;
  flagKey: string | null;
  configuration?: Configuration;
  flagsHref: string;
}) {
  return (
    <Card className="min-w-0 gap-4 p-5 text-sm">
      <h2 className="font-semibold">Testing percentage rollouts</h2>
      <p>
        ToggleHub uses deterministic user bucketing for percentage-based rollouts. Evaluating the same user
        identifier with the same flag configuration and bucketing inputs should produce a consistent result.
      </p>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <dt className="font-medium">Configured rollout</dt>
          <dd className="text-muted-foreground">
            {flagKey ? (
              <>
                <span className="font-mono">{flagKey}</span> in {environmentName}:{" "}
                <span className="font-mono">{rolloutLabel(configuration)}</span> (management API)
              </>
            ) : (
              "Select a feature flag to see its configuration."
            )}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="font-medium">One identifier</dt>
          <dd className="text-muted-foreground">
            The API returns true or false for that identifier. Repeating it returns the same value while the
            configuration is unchanged.
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="font-medium">Population exposure</dt>
          <dd className="text-muted-foreground">
            The share of real users who receive a feature. This playground does not measure it, and a few
            identifiers will not match the configured percentage exactly.
          </dd>
        </div>
      </dl>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Select a flag, enter an identifier, and evaluate.</li>
        <li>Evaluate the same identifier again. The result should not change.</li>
        <li>
          Click Generate test ID, or type another identifier, and evaluate. Compare the two results.
        </li>
        <li>
          Change the rollout on the{" "}
          <Link className="underline" href={flagsHref}>
            feature flags page
          </Link>
          , then evaluate the same identifiers again.
        </li>
      </ol>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        <li>
          The bucket depends only on the flag&apos;s ID and the identifier. The environment and the configured
          percentage are not part of it, so the same identifier keeps its bucket across environments and
          rollout changes.
        </li>
        <li>
          An identifier is included when its bucket is below the configured percentage. Raising the percentage
          keeps identifiers that were already included; lowering it removes some.
        </li>
        <li>
          A disabled flag evaluates to false. A flag at 0% evaluates to false, and a flag at 100% evaluates to
          true. These outcomes do not depend on the identifier.
        </li>
        <li>
          For a flag at 1% to 99%, omitting the identifier evaluates to false.
        </li>
      </ul>
    </Card>
  );
}
