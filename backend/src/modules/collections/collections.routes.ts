import express, { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { collectionsController, createCollectionsController } from "./collections.controller.js";
import { collectionsService, type CollectionsService } from "./collections.service.js";

type CollectionsRouterOptions = {
  authenticate?: RequestHandler;
  service?: CollectionsService;
};

export function createCollectionsRouter(options: CollectionsRouterOptions = {}) {
  const router = Router();
  const authenticate = options.authenticate ?? requireAuth;
  const service = options.service ?? collectionsService;
  const controller = service === collectionsService ? collectionsController : createCollectionsController(service);

  router.use(authenticate, express.json({ limit: "600kb" }));
  router.get("/", controller.list);
  router.post("/", controller.create);
  router.get("/:id", controller.get);
  router.patch("/:id", controller.update);
  router.delete("/:id", controller.delete);
  router.post("/:id/requests", controller.createRequest);
  router.patch("/:id/requests/:requestId", controller.updateRequest);
  router.delete("/:id/requests/:requestId", controller.deleteRequest);
  return router;
}

export default createCollectionsRouter();
