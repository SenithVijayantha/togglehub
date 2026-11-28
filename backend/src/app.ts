import express from "express";

const app = express();
app.use(express.json());

const apiV1 = express.Router();

apiV1.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/v1", apiV1);

export default app;
