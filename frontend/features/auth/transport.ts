import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

interface Access {
  token(): string | undefined;
  generation(): number;
  refresh(): Promise<string>;
  invalidate(): void;
}

type TrackedRequest = InternalAxiosRequestConfig & {
  sessionGeneration?: number;
  sessionRetry?: boolean;
};
let active: Access | undefined;
/** Connects the browser session so interceptors read the latest token on each request. */
export function connectAccess(access: Access) {
  active = access;
}

/** Installs bearer authentication and one retry for eligible 401 responses before error normalization. */
export function installAccess(client: AxiosInstance) {
  client.interceptors.request.use((config: TrackedRequest) => {
    const access = active;
    const token = access?.token();
    if (
      config.sessionGeneration !== undefined &&
      (!token || config.sessionGeneration !== access?.generation())
    )
      throw new axios.CanceledError("Session changed");
    if (!token || !access) return config;
    const base = new URL(client.defaults.baseURL!);
    const url = new URL(client.getUri(config), base);
    const prefix = base.pathname.replace(/\/$/, "") + "/";
    // Limit bearer credentials to the configured API origin and path.
    if (url.origin !== base.origin || !url.pathname.startsWith(prefix))
      return config;
    const path = url.pathname.slice(prefix.length);
    // Evaluation uses API keys. Only the profile endpoint uses bearer auth within /auth.
    if (
      path.startsWith("evaluate") ||
      (path.startsWith("auth/") && path !== "auth/me")
    )
      return config;
    // Management routes accept bearer authorization, while credentialed CORS is scoped to /auth.
    if (path !== "auth/me") config.withCredentials = false;
    config.sessionGeneration = access.generation();
    config.headers.set("Authorization", "Bearer " + token);
    return config;
  });
  client.interceptors.response.use(
    (response) => {
      const config: TrackedRequest = response.config;
      if (
        config.sessionGeneration !== undefined &&
        config.sessionGeneration !== active?.generation()
      )
        throw new axios.CanceledError("Session changed");
      return response;
    },
    async (error: unknown) => {
      if (
        !axios.isAxiosError(error) ||
        error.response?.status !== 401 ||
        !error.config
      )
        throw error;
      const config: TrackedRequest = error.config;
      const access = active;
      if (
        !access ||
        config.sessionGeneration !== access.generation() ||
        !access.token()
      )
        throw error;
      if (config.sessionRetry) {
        if (config.headers.get("Authorization") === "Bearer " + access.token())
          access.invalidate();
        throw error;
      }
      config.sessionRetry = true;
      // A delayed 401 may carry an older token. Retry with the current token if it already changed.
      if (config.headers.get("Authorization") === "Bearer " + access.token())
        await access.refresh();
      if (config.sessionGeneration !== access.generation() || !access.token())
        throw error;
      return client.request(config);
    },
  );
}
