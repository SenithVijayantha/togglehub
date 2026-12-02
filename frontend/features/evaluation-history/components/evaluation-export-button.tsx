"use client";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { eventsToCsv, eventsToJson, exportFileName, type EvaluationEvent } from "../model";

/**
 * Exports only the records already loaded on this page. The backend has no bounded bulk export, so the
 * browser never downloads the whole history. The file contains recorded fields only; no credentials.
 */
export function EvaluationExportButton({
  events,
  environmentKey,
  page,
}: {
  events: EvaluationEvent[];
  environmentKey: string;
  page: number;
}) {
  function download(kind: "csv" | "json") {
    try {
      const content = kind === "csv" ? eventsToCsv(events) : eventsToJson(events);
      const type = kind === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8";
      const url = URL.createObjectURL(new Blob([content], { type }));
      const link = document.createElement("a");
      link.href = url;
      link.download = exportFileName(environmentKey, kind);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.add({ title: `Exported ${events.length} record${events.length === 1 ? "" : "s"} from page ${page}` });
    } catch {
      toast.add({ title: "Export failed. Try again.", type: "error" });
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" disabled={!events.length}>
            <Download />
            Export page
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => download("csv")}>CSV (this page)</DropdownMenuItem>
        <DropdownMenuItem onClick={() => download("json")}>JSON (this page)</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
