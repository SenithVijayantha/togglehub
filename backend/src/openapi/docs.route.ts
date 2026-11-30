import express from "express";
import swaggerUi from "swagger-ui-express";
import { generateDocument } from "./document";

export function documentationRouter() {
  const router = express.Router();
  const document = generateDocument();
  router.get("/openapi.json", (_req, res) => res.json(document));
  router.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(null, {
      customSiteTitle: "ToggleHub API",
      swaggerOptions: {
        url: "../openapi.json",
        withCredentials: true,
        validatorUrl: null,
      },
    }),
  );
  return router;
}
