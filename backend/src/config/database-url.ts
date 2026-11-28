import { z } from "zod";

const urlError = "must be a PostgreSQL connection URL (postgres:// or postgresql://)";

export const databaseUrlSchema = z.string({ error: urlError }).refine((value) => {
  if (!/^postgres(?:ql)?:\/\/[^\s#]+$/i.test(value)) return false;

  try {
    decodeURI(value);
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}, { error: urlError });
