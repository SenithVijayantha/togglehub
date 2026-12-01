"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "../provider";
import { browserSession } from "../session";

export function DashboardEntry() {
  const auth = useAuth();
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: () => browserSession(client).logout(),
    retry: false,
  });

  if (auth.status !== "authenticated") return null;

  return (
    <main className="mx-auto w-full max-w-xl space-y-5 px-6 py-12">
      <h1 className="text-3xl font-semibold">Dashboard</h1>
      <p>Signed in as {auth.user.email}</p>
      <Button
        variant="outline"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        Sign out
      </Button>
    </main>
  );
}
