import type { RequestHandler } from "express";
import { apiKeyFormat, hashApiKey } from "./api-keys.crypto";
import { findActive } from "./api-keys.repository";

export interface ApiKeyAuthContext {
  apiKeyId: string;
  projectId: string;
  environmentId: string;
}

declare global {
  namespace Express {
    interface Request {
      apiKeyAuth?: ApiKeyAuthContext;
    }
  }
}

export const requireApiKeyAuthentication: RequestHandler = async (req, res, next) => {
  const values = req.headersDistinct["x-api-key"];
  const key = values?.length === 1 ? values[0] : undefined;
  const context = key && apiKeyFormat.test(key) ? await findActive(hashApiKey(key)) : undefined;
  if (!context) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  req.apiKeyAuth = context;
  next();
};
