"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { browserSession } from "../session";
import { useAuth } from "../provider";
import { destination } from "../destination";

/**
 * Gates guest and protected layouts on the resolved browser session.
 * Express enforces API authorization independently of this navigation guard.
 */
export function Guard({
  guest = false,
  children,
}: {
  guest?: boolean;
  children: ReactNode;
}) {
  const auth = useAuth();
  const client = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Keep the return destination internal in both redirect directions.
    if (guest && auth.status === "authenticated")
      router.replace(
        destination(new URLSearchParams(location.search).get("next")),
      );
    if (!guest && auth.status === "unauthenticated")
      router.replace(
        "/login?next=" +
          encodeURIComponent(
            destination(pathname + location.search + location.hash),
          ),
      );
  }, [auth.status, guest, router, pathname]);

  if (auth.status === "error" || auth.status === "logout-error") {
    const logout = auth.status === "logout-error";

    return (
      <main className="m-auto p-6">
        <ErrorState
          message={
            logout
              ? "Local access cleared. Retry to finish signing out on the server."
              : "Could not restore your session."
          }
          onRetry={() =>
            void browserSession(client)[logout ? "logout" : "restore"]()
          }
        />
      </main>
    );
  }

  // Keep children unmounted during restoration and while redirects are pending.
  if (auth.status === (guest ? "unauthenticated" : "authenticated"))
    return children;
  
  return (
    <main className="m-auto p-6">
      <LoadingState label="Checking session…" />
    </main>
  );
}
