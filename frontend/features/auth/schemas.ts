import { z } from "zod";

export const email = z.string().trim().toLowerCase().max(255).pipe(z.email());
export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(128),
});
export const registerSchema = loginSchema
  .extend({
    name: z.string().trim().min(1, "Enter your name").max(100),
    password: z.string().min(12, "Use at least 12 characters").max(128),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords must match",
  });
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = Omit<
  z.infer<typeof registerSchema>,
  "confirmPassword"
>;
