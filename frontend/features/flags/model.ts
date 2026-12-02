import { z } from "zod";
import { projectForm, projectKeys, type Project } from "../projects/model";

export const flagForm = projectForm.extend({
  key: z
    .string()
    .max(100)
    .regex(
      /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/,
      "Use lowercase letters or numbers separated by single hyphens or underscores.",
    ),
});

export type Values = z.infer<typeof flagForm>;

export interface Flag extends Project {
  projectId: string;
}

export interface Configuration {
  id: string;
  flagId: string;
  projectId: string;
  environmentId: string;
  enabled: boolean;
  rolloutPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface FlagDetails extends Flag {
  configurations: Configuration[];
}

export type Change =
  | { enabled: boolean; rolloutPercentage?: never }
  | { rolloutPercentage: number; enabled?: never };

  export const flagKeys = {
  scope: (p: string) => [...projectKeys.scope(p), "flags"] as const,
  list: (p: string) => [...flagKeys.scope(p), "list"] as const,
  detail: (p: string, f: string) =>
    [...flagKeys.scope(p), "detail", f] as const,
  config: (c: Configuration) =>
    [
      ...flagKeys.scope(c.projectId),
      "write",
      c.flagId,
      c.environmentId,
    ] as const,
};

export function percentage(input: string) {
  if (!input.trim()) return null;
  const n = Number(input);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
}

export function configurationFor(flag: FlagDetails, environmentId?: string) {
  return flag.configurations.find(
    (c) =>
      c.environmentId === environmentId &&
      c.flagId === flag.id &&
      c.projectId === flag.projectId,
  );
}

export function replaceConfiguration(
  flag: FlagDetails,
  c: Configuration,
): FlagDetails {
  if (flag.id !== c.flagId || flag.projectId !== c.projectId) return flag;
  return {
    ...flag,
    configurations: flag.configurations.map((old) =>
      old.id === c.id ? c : old,
    ),
  };
}
