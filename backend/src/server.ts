import "dotenv/config";
import app from "./app";

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PORT must be an integer between 0 and 65535");
}

const server = app.listen(port, () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`ToggleHub listening on port ${address.port}`);
  }
});
