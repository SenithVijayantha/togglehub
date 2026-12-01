import { z } from "zod";
export interface Project {
  id: string;
  name: string;
  description: string | null;
  key: string;
  createdAt: string;
  updatedAt: string;
}
export interface ProjectDetail extends Project {
  environments: { id: string; name: string; key: string }[];
}
export const projectForm = z.object({
  name: z.string().trim().min(1, "Enter a project name").max(100),
  description: z.string().trim().max(5000),
});
export type Values = z.infer<typeof projectForm>;
export type Patch = Partial<{ name: string; description: string | null }>;
export function changes(values: Values, original?: Project): Patch {
  const patch: Patch = {};
  if (values.name !== original?.name) patch.name = values.name;
  if (values.description !== (original?.description ?? ""))
    patch.description = values.description || null;
  return patch;
}
export const projectKeys = {
  lists: ["projects", "list"] as const,
  list: (page: number, limit: number) =>
    ["projects", "list", page, limit] as const,
  scope: (id: string) => ["projects", "workspace", id] as const,
  detail: (id: string) => ["projects", "workspace", id, "detail"] as const,
};
export const validId = (id: string) => z.uuid().safeParse(id).success;
