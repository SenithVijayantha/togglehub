"use client";
import { Suspense, useState, type ReactNode } from "react";
import { EnvironmentSelector } from "@/features/environments/components/environment-selector";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Boxes,
  Folder,
  PanelLeft,
  Menu,
  Layers,
  Flag,
  FlaskConical,
  KeyRound,
  History,
  Settings,
  LayoutDashboard,
  ChevronsUpDown,
  SunMoon,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProject } from "@/features/projects/queries";
import { ProjectDialog } from "@/features/projects/components/project-dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/toast";
import { AccountMenu } from "./account-menu";
import { ProjectSwitcher } from "./project-switcher";

function Sidebar({
  id,
  name,
  compact,
  close,
  switcher,
}: {
  id: string;
  name: string;
  compact: boolean;
  close: () => void;
  switcher: () => void;
}) {
  const path = usePathname(),
    base = "/projects/" + id;

  function item(label: string, Icon: LucideIcon, href?: string) {
    const classes =
      "flex min-h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold";
    const content = (
      <>
        <Icon className="size-4 shrink-0" />
        {!compact && label}
      </>
    );

    return href ? (
      <Link
        key={label}
        className={classes}
        aria-label={label}
        title={label}
        aria-current={path === href ? "page" : undefined}
        href={href}
        onClick={close}
      >
        {content}
      </Link>
    ) : (
      <Button
        variant="ghost"
        key={label}
        disabled
        aria-label={label + " (coming soon)"}
        title={label + " (coming soon)"}
        className={classes + " justify-start text-muted-foreground"}
      >
        {content}
      </Button>
    );
  }

  return (
    <div className="flex h-full flex-col gap-5 bg-sidebar p-3 text-sidebar-foreground">
      <Link
        href="/projects"
        onClick={close}
        title="ToggleHub"
        className="flex items-center gap-2 px-1 font-semibold tracking-tight"
      >
        <Boxes className="size-6 shrink-0" />
        {!compact && "ToggleHub"}
      </Link>
      <Button
        variant="outline"
        title="Switch project"
        aria-label="Switch project"
        onClick={switcher}
        className="justify-between"
      >
        {!compact && (
          <span className="truncate">{id ? name : "Switch project"}</span>
        )}
        <ChevronsUpDown />
      </Button>
      <nav aria-label="Dashboard navigation" className="grid gap-1">
        {item("Projects", Folder, "/projects")}
        {id && (
          <>
            {!compact && (
              <p className="mt-4 px-2 text-xs text-muted-foreground">
                Workspace
              </p>
            )}
            {item("Overview", LayoutDashboard, base)}
            {item("Feature Flags", Flag, base + "/flags")}
            {item("Environments", Layers, base + "/environments")}
            {item("API Keys", KeyRound, base + "/api-keys")}
            {item("Playground", FlaskConical, base + "/playground")}
            {item("Evaluation History", History, base + "/evaluation-history")}
            {!compact && (
              <p className="mt-4 px-2 text-xs text-muted-foreground">
                Settings
              </p>
            )}
            {item("Project Settings", Settings, base + "/settings")}
          </>
        )}
      </nav>
      <AccountMenu compact={compact} />
    </div>
  );
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { projectId: id = "" } = useParams<{ projectId?: string }>(),
    path = usePathname();

  const project = useProject(id),
    name = project.isError
      ? "Unavailable project"
      : project.data?.name || "Project";
  const [compact, setCompact] = useState(false);
  const [panel, setPanel] = useState<"mobile" | "switch" | "create" | null>(
    null,
  );
  const { resolvedTheme, setTheme } = useTheme();
  const sidebarProps = {
    id,
    name,
    close: () => setPanel(null),
    switcher: () => setPanel("switch"),
  };
  const section = path.endsWith("/settings")
    ? "Settings"
    : path.endsWith("/environments")
      ? "Environments"
      : path.split("/")[3] === "flags"
        ? "Feature flags"
        : path.split("/")[3] === "playground"
          ? "Playground"
          : path.split("/")[3] === "evaluation-history"
            ? "Evaluation history"
            : null;

  return (
    <Toaster timeout={4500}>
      <div className="flex h-dvh">
        <aside
          className={
            "hidden shrink-0 border-r md:block " + (compact ? "w-16" : "w-56")
          }
        >
          <Sidebar {...sidebarProps} compact={compact} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-14 items-center gap-3 border-b px-4">
            <Button
              className="hidden md:inline-flex"
              size="icon"
              variant="ghost"
              aria-expanded={!compact}
              aria-label="Toggle sidebar"
              onClick={() => setCompact(!compact)}
            >
              <PanelLeft />
            </Button>
            <Button
              className="md:hidden"
              size="icon"
              variant="ghost"
              aria-label="Open navigation"
              onClick={() => setPanel("mobile")}
            >
              <Menu />
            </Button>
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap text-sm">
                <BreadcrumbItem>
                  {id ? (
                    <BreadcrumbLink render={<Link href="/projects" />}>
                      Projects
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage>Projects</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {id && (
                  <>
                    <BreadcrumbSeparator>/</BreadcrumbSeparator>
                    <BreadcrumbItem className="min-w-0">
                      {section ? (
                        <BreadcrumbLink
                          className="truncate"
                          render={<Link href={"/projects/" + id} />}
                        >
                          {name}
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage className="truncate">
                          {name}
                        </BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </>
                )}
                {section && (
                  <>
                    <BreadcrumbSeparator>/</BreadcrumbSeparator>
                    <BreadcrumbItem>
                      <BreadcrumbPage>{section}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            <Button
              className="ml-auto shrink-0"
              size="icon"
              variant="ghost"
              aria-label="Toggle theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <SunMoon />
            </Button>
          </header>
          {id && project.data && (
            <div className="flex min-h-11 items-center gap-3 border-b px-4">
              <span className="text-xs text-muted-foreground">Environment</span>
              <Suspense>
                <EnvironmentSelector key={id} projectId={id} />
              </Suspense>
            </div>
          )}
          <main className="flex-1 overflow-auto">
            <div className="mx-auto p-4">{children}</div>
          </main>
        </div>
      </div>
      <Sheet
        open={panel === "mobile"}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <SheetContent side="left" className="overflow-y-auto">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Sidebar {...sidebarProps} compact={false} />
        </SheetContent>
      </Sheet>
      <Dialog
        open={panel === "switch"}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md"
        >
          <ProjectSwitcher
            selected={id}
            close={sidebarProps.close}
            create={() => setPanel("create")}
          />
        </DialogContent>
      </Dialog>
      {panel === "create" && (
        <ProjectDialog
          operation={{ kind: "create" }}
          close={sidebarProps.close}
        />
      )}
    </Toaster>
  );
}
