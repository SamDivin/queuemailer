import { createService } from "./service.js";
import express from "express";
const service = await createService();
const host = express();
host.get("/", (_req, res) => res.redirect("/apps/queuemailer/"));
host.use("/apps/queuemailer", service.app);
