import { z } from "zod";
import { createProject, projectId } from "../projects/projects.validation";

export const createApiKey = createProject.pick({ name: true });
export const environmentParams = z.object({
  projectId,
  environmentId: projectId,
});
export const keyParams = z.object({ apiKeyId: projectId });
