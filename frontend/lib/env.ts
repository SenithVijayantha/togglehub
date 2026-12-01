import { z } from "zod";

const apiUrl = z.url({ protocol: /^https?$/ }).refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password && !url.search && !url.hash;
});
const result = apiUrl.safeParse(process.env.NEXT_PUBLIC_API_URL);
if (!result.success) {
  throw new Error(
    "Set NEXT_PUBLIC_API_URL to the absolute HTTP(S) API base URL, including /api/v1, without credentials, query, or fragment.",
  );
}
export const env = { apiUrl: result.data };
