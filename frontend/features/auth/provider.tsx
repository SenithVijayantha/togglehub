"use client";
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  browserSession,
  initial,
  snapshot,
  subscribe,
  type Session,
} from "./session";

const Context = createContext<Session>(initial);

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const session = useSyncExternalStore(subscribe, snapshot, () => initial);

  useEffect(() => {
    browserSession(client);
  }, [client]);

  return <Context.Provider value={session}>{children}</Context.Provider>;
}
export function useAuth() {
  return useContext(Context);
}
