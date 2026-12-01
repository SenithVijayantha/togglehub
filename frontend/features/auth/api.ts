import { apiClient } from "@/lib/api-client";

import type { LoginInput, RegisterInput } from "./schemas";

/** Public profile returned by the registration and profile endpoints. */
export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

type Tokens = { accessToken: string };

/** Calls the Express authentication endpoints through the shared Axios client. */
export const authApi = {
  /** Creates an account without starting a session. */
  async register(input: RegisterInput) {
    await apiClient.post<{ user: User }>("/auth/register", input);
  },
  /** Returns an access token. The browser accepts the refresh cookie from the response. */
  async login(input: LoginInput) {
    return (await apiClient.post<Tokens>("/auth/login", input)).data
      .accessToken;
  },
  /** Exchanges the browser's refresh cookie for a new access token and rotated cookie. */
  async refresh() {
    return (await apiClient.post<Tokens>("/auth/refresh")).data.accessToken;
  },
  /** Requests server-side session revocation and cookie removal. */
  async logout() {
    await apiClient.post("/auth/logout");
  },
  /** Retrieves the bearer-authenticated profile with cancellation support. */
  async profile(signal: AbortSignal) {
    return (await apiClient.get<{ user: User }>("/auth/me", { signal })).data
      .user;
  },
};
