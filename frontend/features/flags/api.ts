import { apiClient, ApiError } from "@/lib/api-client";
import type { Patch } from "../projects/model";
import type { Flag, FlagDetails, Configuration, Change } from "./model";

const collection = (p: string) => "/projects/" + p + "/flags";
const item = (id: string) => "/flags/" + id;

export const flagsApi = {
  async list(p: string, signal: AbortSignal) {
    return (
      await apiClient.get<{ flags: FlagDetails[] }>(collection(p), { signal })
    ).data.flags;
  },

  async detail(p: string, f: string, signal: AbortSignal) {
    const { flag } = (
      await apiClient.get<{ flag: FlagDetails }>(item(f), { signal })
    ).data;

    if (flag.projectId !== p)
      throw new ApiError(
        "Feature flag unavailable in this project.",
        "http",
        404,
      );

      return flag;
  },

  async create(
    p: string,
    values: { name: string; key: string; description: string | null },
  ) {

    return (await apiClient.post<{ flag: Flag }>(collection(p), values)).data
      .flag;
  },

  async update(id: string, values: Patch) {
    return (await apiClient.patch<{ flag: Flag }>(item(id), values)).data.flag;
  },

  async remove(id: string) {
    await apiClient.delete(item(id));
  },

  async configure(c: Configuration, change: Change) {
    return (
      await apiClient.patch<{ configuration: Configuration }>(
        item(c.flagId) + "/environments/" + c.environmentId,
        change,
      )
    ).data.configuration;
  },
};
