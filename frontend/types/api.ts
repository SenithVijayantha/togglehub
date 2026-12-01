import { z } from "zod";

export const apiErrorResponse = z.object({
  error: z.string(),
  fields: z.array(z.string()).optional(),
});
export type ApiErrorResponse = z.infer<typeof apiErrorResponse>;

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
