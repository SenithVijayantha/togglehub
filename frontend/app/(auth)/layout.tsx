import { Suspense, type ReactNode } from "react";
import { Guard } from "@/features/auth/components/guard";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <Guard guest>{children}</Guard>
    </Suspense>
  );
}
