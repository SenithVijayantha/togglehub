import type { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { authApi, type User } from "./api";
import type { LoginInput } from "./schemas";
import { connectAccess } from "./transport";

/** Public session state. The access token stays inside the browser coordinator. */
export type Session =
  | { status: "authenticated"; user: User }
  | { status: "loading" | "unauthenticated" | "error" | "logout-error" };

export const initial: Session = { status: "loading" };

const markerKey = "togglehub.session-change";
let state: Session = initial;
const listeners = new Set<() => void>();

/** Subscribes to session changes and returns an unsubscribe callback. */
export const subscribe = (fn: () => void) => {
  listeners.add(fn);

  return () => {
    listeners.delete(fn);
  };
};

/** Returns the current snapshot for React's external-store subscription. */
export const snapshot = () => state;

function publish(next: Session) {
  state = next;
  for (const fn of listeners) fn();
}

/** Starts the browser session coordinator and attempts to restore the session. */
function start(client: QueryClient) {
  let token: string | undefined;
  let generation = 0;
  let refreshing: Promise<string> | undefined;
  let restoring: Promise<void> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  let marker = localStorage.getItem(markerKey);

  function locked<T>(work: () => Promise<T>) {
    // The queue serializes cookie changes within this tab. Web Locks extend that to same-origin tabs.
    const run = async (): Promise<T> =>
      navigator.locks
        ? await navigator.locks.request(markerKey, work)
        : await work();

    const task = queue.then(run, run);
    queue = task.catch(() => {});
    
    return task;
  }

  function reset(next: Session) {
    // Advance the generation so in-flight responses cannot restore the old session or its cached data.
    generation++;

    token = undefined;
    refreshing = undefined;
    restoring = undefined;
    
    void client.cancelQueries();
    client.clear();
    
    publish(next);
  }

  function mark(kind: string) {
    // Store a nonsecret change marker so other tabs can discard their local session.
    marker = kind + ":" + crypto.randomUUID();
    localStorage.setItem(markerKey, marker);
  }

  function check(version: number) {
    // Read storage directly because the other tab's event may still be queued.
    if (version !== generation || marker !== localStorage.getItem(markerKey))
      throw new Error("Session changed");
  }

  /** Shares one refresh promise between session restoration and concurrent request retries. */
  function refresh() {
    if (refreshing) return refreshing;
    const version = generation;
    const pending = locked(async () => {
      check(version);
      if (marker?.startsWith("logout")) throw new Error("Signed out");
      const value = await authApi.refresh();
      check(version);
      token = value;
      return value;
    })
      .catch((error) => {
        if (generation === version)
          reset({
            status:
              error instanceof ApiError && error.status === 401
                ? "unauthenticated"
                : "error",
          });
        throw error;
      })
      .finally(() => {
        if (refreshing === pending) refreshing = undefined;
      });
    refreshing = pending;
    return pending;
  }

  /** Fetches the user profile before publishing an authenticated session. */
  async function profile(version: number) {
    const user = await client.fetchQuery({
      queryKey: ["auth", "me", version],
      queryFn: ({ signal }) => authApi.profile(signal),
      retry: false,
    });
    check(version);
    publish({ status: "authenticated", user });
  }

  /** Restores the session from the browser-managed cookie and loads the profile. */
  function restore() {
    if (restoring) return restoring;
    // A failed logout leaves a marker that blocks restoration until logout is retried or login succeeds.
    if (marker?.startsWith("logout")) {
      publish({
        status: marker.startsWith("logout-pending")
          ? "logout-error"
          : "unauthenticated",
      });
      return Promise.resolve();
    }
    const version = generation;
    publish(initial);
    const pending = refresh()
      .then(() => profile(version))
      .catch(() => {
        if (generation === version) reset({ status: "error" });
      })
      .finally(() => {
        if (restoring === pending) restoring = undefined;
      });
    restoring = pending;
    return pending;
  }

  /** Starts a new session, clears previous user data, and loads the signed-in profile. */
  async function login(input: LoginInput) {
    const version = generation;
    await locked(async () => {
      check(version);
      const value = await authApi.login(input);
      check(version);
      reset(initial);
      mark("login");
      token = value;
    });
    const current = generation;
    try {
      await profile(current);
    } catch (e) {
      if (generation === current) reset({ status: "error" });
      throw e;
    }
  }

  /** Clears local access immediately and queues server-side revocation behind cookie changes. */
  async function logout() {
    reset(initial);
    mark("logout-pending");
    const version = generation;
    try {
      await locked(async () => {
        check(version);
        await authApi.logout();
        check(version);
        mark("logout");
      });
      publish({ status: "unauthenticated" });
    } catch {
      if (generation === version) publish({ status: "logout-error" });
    }
  }

  connectAccess({
    token: () => token,
    generation: () => generation,
    refresh,
    invalidate: () => reset({ status: "unauthenticated" }),
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== markerKey) return;
    const latest = localStorage.getItem(markerKey);
    if (marker === latest) return;
    marker = latest;
    reset(initial);
    void restore();
  });
  void restore();
  return { login, logout, restore };
}

let instance: ReturnType<typeof start> | undefined;

/** Reuses the coordinator across browser renders. Call from a browser effect or event handler. */
export function browserSession(client: QueryClient) {
  return (instance ??= start(client));
}
