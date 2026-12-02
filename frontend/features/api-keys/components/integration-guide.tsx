import { env } from "@/lib/env";
import { Card } from "@/components/ui/card";
import { CopyButton } from "./copy-button";

const base = env.apiUrl.replace(/\/$/, "") + "/evaluate";
const endpoint = base + "/new_checkout?targetingKey=user-123";
const snippets = [
  ["cURL", `curl '${endpoint}' -H 'X-API-Key: YOUR_API_KEY'`],
  [
    "Server-side JavaScript",
    `// Set TOGGLEHUB_API_KEY=YOUR_API_KEY in your server environment.\nconst response = await fetch("${endpoint}", {\n  headers: { "X-API-Key": process.env.TOGGLEHUB_API_KEY }\n});\nif (!response.ok) throw new Error("Evaluation failed: " + response.status);\nconst flag = await response.json();`,
  ],
  ["Example response", '{ "key": "new_checkout", "enabled": true }'],
];

export function IntegrationGuide() {

  return (
    <Card className="gap-3 p-4 text-sm">
      <details>
        <summary className="cursor-pointer font-medium">
          Connect a server application
        </summary>
        <div className="mt-3 space-y-4">
          <p>
            Dashboard requests use your signed-in session. Evaluation requests
            use the X-API-Key header for the application’s environment. Replace
            new_checkout with an existing flag key.
          </p>
          <p>
            Evaluation base URL <code className="break-all">{base}</code>
          </p>
          {snippets.map(([label, value]) => (
            <section key={label} className="min-w-0 space-y-2">
              <h3 className="font-medium">{label}</h3>
              <pre className="overflow-x-auto rounded-md bg-muted p-3">
                {value}
              </pre>
              <CopyButton value={value} label={"Copy " + label} />
            </section>
          ))}
          <p>
            Keep keys in server-side environment variables. Keep them out of Git
            and public frontend bundles. Revoke and replace compromised keys.
          </p>
          <a
            className="underline"
            href={new URL("../docs/", env.apiUrl.replace(/\/$/, "") + "/").href}
          >
            API documentation (when enabled)
          </a>
        </div>
      </details>
      <details>
        <summary className="cursor-pointer font-medium">
          Rotate an API key
        </summary>
        <ol className="mt-3 list-decimal space-y-1 pl-5">
          <li>Create a new key for the same environment.</li>
          <li>Update the application configuration with the new key.</li>
          <li>Verify that feature flag evaluation succeeds.</li>
          <li>Revoke the previous key.</li>
        </ol>
      </details>
    </Card>
  );
}
