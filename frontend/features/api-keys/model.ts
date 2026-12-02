import { z } from "zod";
import { projectForm, projectKeys } from "../projects/model";

export const keyForm = projectForm.pick({ name: true });
export const metadata = z.object({
  id: z.string(),
  environmentId: z.string(),
  name: z.string(),
  keyPrefix: z.string(),
  createdAt: z.string(),
  expiresAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
});
export type KeyMetadata = z.infer<typeof metadata>;
export interface Scope {
  projectId: string;
  environmentId: string;
}
export interface Issued {
  apiKey: KeyMetadata;
  key: string;
}
export const listScope = ({ projectId, environmentId }: Scope) =>
  [...projectKeys.scope(projectId), "api-keys", environmentId] as const;
export const listKey = (scope: Scope, page: number, limit: number) =>
  [...listScope(scope), page, limit] as const;
export function statusOf(key: KeyMetadata, now = Date.now()) {
  if (key.revokedAt) return "Revoked";
  if (key.expiresAt && Date.parse(key.expiresAt) <= now) return "Expired";
  return "Active";
}
export function scopedMetadata(raw: unknown, scope: Scope) {
  const row = metadata.parse(raw);
  if (row.environmentId !== scope.environmentId)
    throw new Error("Unexpected API key environment.");
  return row;
}
