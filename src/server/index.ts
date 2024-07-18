import { createService } from "./service.js";
import express from "express";
const service = await createService();
const host = express();
host.get("/", (_req, res) => res.redirect("/apps/queuemailer/"));
host.use("/apps/queuemailer", service.app);
const server = host.listen(Number(process.env.PORT ?? 4031), "0.0.0.0", () =>
  console.log("queuemailer listening"),
);
process.once("SIGTERM", () => {
  server.close();
  void service.dispose();
});
