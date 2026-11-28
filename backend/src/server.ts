import app from "./app";
import { env } from "./config/env";
import { logger } from "./logger";

const server = app.listen(env.PORT, () => {
  const address = server.address();
  if (address && typeof address === "object") {
    logger.info({ port: address.port }, "ToggleHub listening");
  }
});
