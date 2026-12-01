"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import { authApi } from "../api";
import { browserSession } from "../session";
import { loginSchema, registerSchema } from "../schemas";
import { destination } from "../destination";

const loginFields = loginSchema.extend({
  name: z.string(),
  confirmPassword: z.string(),
});
type Values = z.infer<typeof registerSchema>;

export function AuthPage({ registration = false }: { registration?: boolean }) {
  const client = useQueryClient();
  const router = useRouter();
  const params = useSearchParams();
  const next = encodeURIComponent(destination(params.get("next")));
  const [visible, setVisible] = useState(false);
  const submitting = useRef(false);
  const form = useForm<Values>({
    resolver: zodResolver(registration ? registerSchema : loginFields),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: async (values: Values) => {
      const { name, email, password } = values;
      if (registration) {
        await authApi.register({ name, email, password });
        router.replace("/login?registered=1&next=" + next);
      } else await browserSession(client).login({ email, password });
    },
  });

  function field(
    key: keyof Values,
    label: string,
    type: string,
    autoComplete: string,
  ) {
    const error = form.formState.errors[key];

    return (
      <div className="space-y-1.5">
        <label htmlFor={key} className="text-sm font-medium">
          {label}
        </label>
        <input
          id={key}
          type={type}
          autoComplete={autoComplete}
          {...form.register(key)}
          aria-invalid={!!error}
          aria-describedby={error ? key + "-error" : undefined}
          className="h-10 w-full border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
        />
        {error && (
          <p
            id={key + "-error"}
            role="alert"
            className="text-sm text-destructive"
          >
            {error.message}
          </p>
        )}
      </div>
    );
  }

  return (
    <main className="flex min-h-svh items-center justify-center px-5 py-10">
      <section className="w-full max-w-sm space-y-7">
        <div className="text-lg font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="mr-2 inline-block size-3 bg-primary"
          />
          ToggleHub
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          {registration ? "Create your account" : "Sign in"}
        </h1>
        {!registration && params.get("registered") === "1" && (
          <p role="status" className="text-sm">
            Account created. Sign in to continue.
          </p>
        )}
        <form
          className="space-y-4"
          noValidate
          onSubmit={(event) =>
            void form.handleSubmit(async (values) => {
              if (submitting.current) return;
              submitting.current = true;
              try {
                await mutation.mutateAsync(values);
              } catch {
                /* The mutation exposes the error below. */
              } finally {
                submitting.current = false;
              }
            })(event)
          }
        >
          {registration && field("name", "Name", "text", "name")}
          {field("email", "Email address", "email", "email")}
          {field(
            "password",
            "Password",
            visible ? "text" : "password",
            registration ? "new-password" : "current-password",
          )}
          {registration &&
            field(
              "confirmPassword",
              "Confirm password",
              visible ? "text" : "password",
              "new-password",
            )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={visible}
              onChange={(e) => setVisible(e.target.checked)}
            />
            Show password
          </label>
          {mutation.error && <ErrorState message={mutation.error.message} />}
          <Button
            className="w-full"
            size="lg"
            disabled={form.formState.isSubmitting}
            type="submit"
          >
            {registration
              ? mutation.isPending
                ? "Creating account…"
                : "Create account"
              : mutation.isPending
                ? "Signing in…"
                : "Sign in"}
          </Button>
        </form>
        <Link
          className="text-sm underline underline-offset-4"
          href={(registration ? "/login" : "/register") + "?next=" + next}
        >
          {registration
            ? "Already have an account? Sign in"
            : "Create an account"}
        </Link>
      </section>
    </main>
  );
}
