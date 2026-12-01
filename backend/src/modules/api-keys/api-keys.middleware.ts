import type { RequestHandler } from "express";
import { apiKeyFormat, hashApiKey } from "./api-keys.crypto";
import { findActive } from "./api-keys.repository";

/** Identifies the authenticated API key and the project and environment it can evaluate. */
export interface ApiKeyAuthContext {
  apiKeyId: string;
  projectId: string;
  environmentId: string;
}

declare global {
  namespace Express {
    interface Request {
      /** Populated before downstream handlers run when API key authentication succeeds. */
      apiKeyAuth?: ApiKeyAuthContext;
    }
  }
}

/**
 * Authenticates a single X-API-Key header and attaches its database-resolved scope to the request.
 * Missing, malformed, unknown, revoked, and expired credentials all receive the same 401 response.
 */
export const requireApiKeyAuthentication: RequestHandler = async (
  req,
  res,
  next,
) => {
  // headersDistinct preserves repeated headers so ambiguous credentials can be rejected.
  const values = req.headersDistinct["x-api-key"];
  const key = values?.length === 1 ? values[0] : undefined;
  // Check the format locally before looking up the key by its digest.
  const context =
    key && apiKeyFormat.test(key)
      ? await findActive(hashApiKey(key))
      : undefined;
  if (!context) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  req.apiKeyAuth = context;
  next();
};
