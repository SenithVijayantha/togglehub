import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { Suspense, type ReactNode } from "react";
import { LoadingState } from "@/components/shared/loading-state";
import { Guard } from "@/features/auth/components/guard";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState label="Loading workspace…" />}>
      <Guard>
        <DashboardLayout>{children}</DashboardLayout>
      </Guard>
    </Suspense>
  );
}
