"use client";
import { env } from "@/lib/env";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  buildEvaluationUrl,
  sanitize,
  type EvaluationRecord,
  type EvaluationRequest,
  type SanitizedRequest,
} from "../model";
import { EvaluationCodeExamples } from "./evaluation-code-examples";
import { EvaluationRequestInspector } from "./evaluation-request-inspector";
import { EvaluationResponseInspector } from "./evaluation-response-inspector";

/**
 * Request and Response show the selected history entry. Code examples follow the current configuration.
 * Each tab renders only sanitized data: the API key never reaches this component tree.
 */
export function EvaluationInspector({
  record,
  plannedRequest,
  exampleRequest,
}: {
  record: EvaluationRecord | null;
  plannedRequest: EvaluationRequest | null;
  exampleRequest: EvaluationRequest | null;
}) {
  const preview: SanitizedRequest | null =
    plannedRequest && !record ? sanitize(buildEvaluationUrl(env.apiUrl, plannedRequest)) : null;

  return (
    <Card className="min-w-0 gap-4 p-5">
      <h2 className="font-semibold">Request and response inspector</h2>
      <Tabs defaultValue="request">
        <TabsList aria-label="Inspector sections">
          <TabsTrigger value="request">Request</TabsTrigger>
          <TabsTrigger value="response">Response</TabsTrigger>
          <TabsTrigger value="examples">Code examples</TabsTrigger>
        </TabsList>
        <TabsContent value="request" className="pt-3">
          <EvaluationRequestInspector
            sanitized={record?.sanitized ?? preview}
            request={record?.request ?? plannedRequest}
            planned={!record}
          />
        </TabsContent>
        <TabsContent value="response" className="pt-3">
          <EvaluationResponseInspector record={record} />
        </TabsContent>
        <TabsContent value="examples" className="pt-3">
          <EvaluationCodeExamples request={exampleRequest} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}
