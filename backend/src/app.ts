import express from "express";
import { pinoHttp } from "pino-http";
import { logger } from "./logger";
import { env } from "./config/env";
import { documentationRouter } from "./openapi/docs.route";
import authRouter from "./modules/auth/auth.route";
import projectsRouter, { handleManagementError, managementMiddleware } from "./modules/projects/projects.route";
import { flagsRouter } from "./modules/flags/flags.route";
import { apiKeysRouter } from "./modules/api-keys/api-keys.route";
import { evaluationRouter } from "./modules/evaluation/evaluation.route";

const app = express();

app.use(pinoHttp({
  logger,
  serializers: {
    req(request) {
      return {
        id: request.id,
        method: request.method,
        path: request.url?.split("?", 1)[0],
      };
    },
    res(response) {
      return { statusCode: response.statusCode };
    },
  },
  customLogLevel(_request, response, error) {
    if (error || response.statusCode >= 500) return "error";
    if (response.statusCode >= 400) return "warn";
    return "info";
  },
}));

const apiV1 = express.Router();
if (env.ENABLE_API_DOCS) app.use("/api", documentationRouter());

apiV1.use("/auth", authRouter);
apiV1.use("/evaluate", evaluationRouter);
apiV1.use("/projects", projectsRouter);
apiV1.use("/api-keys", managementMiddleware, apiKeysRouter, handleManagementError);
apiV1.use("/flags", managementMiddleware, flagsRouter, handleManagementError);

apiV1.use(express.json());

apiV1.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/v1", apiV1);

export default app;
