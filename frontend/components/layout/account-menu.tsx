"use client";
import { useAuth } from "@/features/auth/provider";
import { browserSession } from "@/features/auth/session";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ErrorState } from "@/components/shared/error-state";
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
    <div className="mt-auto border-t pt-3">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account menu"
          title={label}
          render={
            <Button
              variant="ghost"
              className="h-auto w-full justify-start px-0"
            />
          }
        >
          <Avatar>
            <AvatarFallback>{label.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          {!compact && <span className="truncate text-sm">{label}</span>}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="block break-words font-medium">{label}</span>
              <span className="block break-all">{auth.user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuItem
              closeOnClick={false}
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              {logout.isPending ? "Signing out…" : "Sign out"}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {logout.isError && <ErrorState message="Could not sign out." />}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
