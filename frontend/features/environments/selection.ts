"use client";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEnvironments } from "./queries";
import { selectedId } from "./model";

function writeSelection(id: string) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("environment", id);
  else url.searchParams.delete("environment");
  window.history.replaceState(null, "", url);
}

export function useSelectedEnvironment(projectId: string) {
  const query = useEnvironments(projectId);
  const path = usePathname();
  const requested = useSearchParams().get("environment");
  const storageKey = "togglehub:environment:" + projectId;
  const active = query.data?.find(
    (env) => env.projectId === projectId && env.id === requested,
  );

  useEffect(() => {
    if (!query.isSuccess || !query.data || window.location.pathname !== path)
      return;
    let remembered = null;
    try {
      remembered = localStorage.getItem(storageKey);
    } catch {
      /* Storage can be unavailable. */
    }
    const current = new URLSearchParams(window.location.search).get(
      "environment",
    );
    const id = selectedId(query.data, projectId, current, remembered);
    if (current !== (id || null)) writeSelection(id);
    try {
      if (id) localStorage.setItem(storageKey, id);
      else localStorage.removeItem(storageKey);
    } catch {
      /* The URL still preserves the selection. */
    }
  }, [path, projectId, requested, query.data, query.isSuccess, storageKey]);

  function select(id: string) {
    if (query.data?.some((env) => env.projectId === projectId && env.id === id))
      writeSelection(id);
  }

  return { query, active, select };
}
