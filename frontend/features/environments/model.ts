import { z } from "zod";
import type { Project } from "../projects/model";

export interface Environment extends Project {
  projectId: string;
}

export const environmentForm = z.object({
  name: z.string().trim().min(1, "Enter an environment name").max(100),
  key: z
    .string()
    .max(100)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters or numbers separated by single hyphens.",
    ),
  description: z.string().trim().max(5000),
});
export type Values = z.infer<typeof environmentForm>;

export type CreateEnvironment = Omit<Values, "description"> & {
  description: string | null;
};

export function suggestKey(name: string) {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100)
    .replace(/-$/, "");
}

export function selectedId(
  environments: Environment[],
  projectId: string,
  requested: string | null,
  remembered: string | null,
) {
  const available = environments.filter((env) => env.projectId === projectId);
  
  return (
    [requested, remembered].find((id) =>
      available.some((env) => env.id === id),
    ) ??
    available[0]?.id ??
    ""
  );
}

export function environmentKind(key: string) {
  if (["production", "prod"].includes(key)) return "production";
  if (["staging", "stage"].includes(key)) return "staging";
  if (["development", "dev"].includes(key)) return "development";
  
  return "custom";
}
