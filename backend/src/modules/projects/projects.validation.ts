import { z } from "zod";

export const projectId = z.uuid();
const fields = {
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(5000).nullable().optional(),
};
export const createProject = z.strictObject(fields);
export const updateDetails = createProject
  .partial()
  .refine((value) => Object.keys(value).length > 0);
export const createEnvironment = createProject.extend({
  key: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
});
const positiveInteger = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int().positive());
export const maxPage = 1000000;
export const maxLimit = 100;
export const pagination = z.strictObject({
  page: positiveInteger.pipe(z.number().max(maxPage)).default(1),
  limit: positiveInteger.pipe(z.number().max(maxLimit)).default(50),
});
export type Details = z.infer<typeof createProject>;
export type Changes = z.infer<typeof updateDetails>;
