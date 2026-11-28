import express from "express";
import { pinoHttp } from "pino-http";
import { logger } from "./logger";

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
app.use(express.json());

const apiV1 = express.Router();

apiV1.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/v1", apiV1);

export default app;
