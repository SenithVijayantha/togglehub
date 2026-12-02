"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { env } from "@/lib/env";
import { sendEvaluation } from "./api";
import {
  buildEvaluationUrl,
  sanitize,
  type EvaluationRecord,
  type EvaluationRequest,
} from "./model";

/**
 * Runs explicit evaluations with temporary component state only. Results never enter a query cache, and the
 * API key lives only in the arguments of one call. Unmounting aborts the pending request, so a result from a
 * previous project or environment cannot reach newer state.
 */
export function useEvaluationRunner() {
  const [pending, setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  const sequence = useRef(0);

  useEffect(() => () => active.current?.abort(), []);

  const run = useCallback(
    async (request: EvaluationRequest, apiKey: string): Promise<EvaluationRecord | null> => {
      // One request at a time prevents duplicate submissions and out-of-order results.
      if (active.current) return null;
      const controller = new AbortController();
      active.current = controller;
      setPending(true);
      const id = String(++sequence.current);
      const startedAt = Date.now();
      const sanitized = sanitize(buildEvaluationUrl(env.apiUrl, request));
      try {
        const outcome = await sendEvaluation(request, apiKey, controller.signal);
        if (controller.signal.aborted) return null;
        return { ...outcome, id, startedAt, request, sanitized };
      } catch (error) {
        if (axios.isCancel(error)) return null;
        return {
          id,
          startedAt,
          request,
          sanitized,
          durationMs: 0,
          failure: { kind: "network", message: "The evaluation request could not be completed." },
        };
      } finally {
        if (active.current === controller) {
          active.current = null;
          setPending(false);
        }
      }
    },
    [],
  );

  const cancel = useCallback(() => active.current?.abort(), []);

  return { pending, run, cancel };
}
