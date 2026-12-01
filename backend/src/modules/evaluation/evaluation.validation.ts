import { z } from "zod";
import { createFlag } from "../flags/flags.validation";

export const flagParams = z.object({ flagKey: createFlag.shape.key });
