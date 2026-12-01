"use client";
import { useAuth } from "@/features/auth/provider";
import { browserSession } from "@/features/auth/session";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

export function AccountMenu({ compact }: { compact: boolean }) {
  const auth = useAuth(),
    client = useQueryClient();

  const logout = useMutation({
    mutationFn: () => browserSession(client).logout(),
    retry: false,
  });

  if (auth.status !== "authenticated") return null;

  const label = auth.user.name || auth.user.email || "Account";

  return (
    <details className="relative mt-auto border-t pt-3">
      <summary
        title={label}
        aria-label="Account menu"
        className="flex cursor-pointer list-none items-center gap-2"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">
          {label.slice(0, 1).toUpperCase()}
        </span>
        {!compact && <span className="truncate text-sm">{label}</span>}
      </summary>
      <div className="absolute bottom-full left-0 z-20 mb-1 w-52 space-y-2 rounded border bg-popover p-3 shadow-sm">
        <p className="break-words text-sm font-medium">{label}</p>
        <p className="break-all text-xs">{auth.user.email}</p>
        <Button
          variant="outline"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {logout.isPending ? "Signing out…" : "Sign out"}
        </Button>
        {logout.isError && <p role="alert">Could not sign out.</p>}
      </div>
    </details>
  );
}
