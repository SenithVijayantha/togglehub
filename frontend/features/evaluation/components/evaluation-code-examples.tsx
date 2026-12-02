import { env } from "@/lib/env";
import { CopyButton } from "@/features/api-keys/components/copy-button";
import {
  buildEvaluationUrl,
  curlExample,
  fetchExample,
  type EvaluationRequest,
} from "../model";

/** Examples use a placeholder or an environment-variable reference. The supplied key is never embedded. */
export function EvaluationCodeExamples({ request }: { request: EvaluationRequest | null }) {
  if (!request)
    return (
      <p className="text-muted-foreground">
        Select a feature flag and correct any invalid fields to generate integration examples.
      </p>
    );

  const url = buildEvaluationUrl(env.apiUrl, request);
  const snippets = [
    ["cURL", curlExample(url)],
    ["JavaScript (fetch)", fetchExample(url)],
  ] as const;

  return (
    <div className="min-w-0 space-y-5">
      <p className="text-xs text-muted-foreground">
        Replace YOUR_API_KEY with a key for the target environment, and keep it on the server. The examples
        match the current mode, flag, and user identifier.
      </p>
      {snippets.map(([label, value]) => (
        <section key={label} className="min-w-0 space-y-2">
          <h3 className="font-medium">{label}</h3>
          <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{value}</pre>
          <CopyButton value={value} label={"Copy " + label} />
        </section>
      ))}
    </div>
  );
}
