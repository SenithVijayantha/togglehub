import "dotenv/config";
import { z } from "zod";
import { databaseUrlSchema } from "./database-url";

const portError = "must be an integer between 0 and 65535";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"], {
    error: "must be development, test, or production",
  }).default("development"),
  PORT: z.string().regex(/^\d+$/, { error: portError })
    .transform(Number)
    .pipe(z.number().int({ error: portError }).min(0, { error: portError }).max(65535, { error: portError }))
    .default(3000),
  DATABASE_URL: databaseUrlSchema,
  JWT_SECRET: z.string({ error: "is required" }).refine((value) => value.trim().length >= 32, {
    error: "must be at least 32 characters after trimming surrounding whitespace",
  }),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*[smhdw]$/, {
    error: "must be a positive duration with a unit (s, m, h, d, or w)",
  }).default("1h"),
  CORS_ORIGIN: z.string().refine((value) => {
    return /^https?:\/\/[^\s@/?#\\]+\/?$/i.test(value) && URL.canParse(value);
  }, { error: "must be an HTTP or HTTPS origin, such as https://app.example.com" })
    .transform((value) => new URL(value).origin)
    .default("http://localhost:5173"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"], {
    error: "must be fatal, error, warn, info, debug, trace, or silent",
  }).default("info"),
}).readonly();

export type Env = z.infer<typeof envSchema>;

const result = envSchema.safeParse(process.env);
if (!result.success) {
  const errors = result.error.issues.map((issue) => `- ${issue.path.join(".")} ${issue.message}`);
  throw new Error(`Invalid backend environment configuration\n${errors.join("\n")}`);
}

export const env: Env = result.data;
