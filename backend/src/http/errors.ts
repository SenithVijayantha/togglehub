import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

/** An expected request failure whose status and message are sent directly to the client. */
export class RequestError extends Error {
  constructor(
    readonly status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Creates Express middleware that maps request and validation errors to JSON responses.
 * @param failureMessage - Public message for unexpected failures that return HTTP 500.
 */
export function handleRequestError(
  failureMessage: string,
): ErrorRequestHandler {
  return (error: unknown, _req, res, next) => {
    // Once headers are committed, Express must handle the partially sent response.
    if (res.headersSent) return next(error);
    if (error instanceof RequestError) {
      res.status(error.status).json({ error: error.message });
    } else if (error instanceof ZodError) {
      res.status(400).json({
        error: "Invalid request",
        // Nested fields use dot-separated paths. A root-level issue has an empty path.
        fields: error.issues.map((issue) => issue.path.join(".")),
      });
    } else if (
      error instanceof URIError &&
      "status" in error &&
      error.status === 400
    ) {
      // Express can reject malformed URL encoding before a route handler runs.
      res.status(400).json({ error: "Invalid request" });
    } else if (
      error instanceof Error &&
      "status" in error &&
      typeof error.status === "number" &&
      [400, 413, 415].includes(error.status)
    ) {
      // Preserve the body parser's status while keeping its diagnostic details private.
      res.status(error.status).json({ error: "Invalid request body" });
    } else {
      res.status(500).json({ error: failureMessage });
    }
  };
}
