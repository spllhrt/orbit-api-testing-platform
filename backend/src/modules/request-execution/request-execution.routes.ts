import { Router, type RequestHandler } from "express";
import express from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../../middleware/require-auth.js";
import { ApiError } from "../../utils/api-error.js";
import { createExecuteRequestController, executeRequest } from "./request-execution.controller.js";
import { executeOutboundRequest } from "./request-execution.service.js";
import type { ExecuteRequestInput, ExecuteRequestResult } from "./request-execution.types.js";

type RequestExecutor = (userId: string, input: ExecuteRequestInput) => Promise<ExecuteRequestResult>;
type RouterOptions = { authenticate?: RequestHandler; execute?: RequestExecutor; limit?: number };

const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  let expectedOrigin: string;
  try { expectedOrigin = new URL(frontendUrl).origin; }
  catch { throw new ApiError(500, "SERVER_CONFIGURATION_ERROR", "The frontend origin is not configured correctly."); }

  if (req.get("origin") !== expectedOrigin || req.get("x-orbit-request") !== "1") {
    throw new ApiError(403, "CSRF_REJECTED", "The request origin could not be verified.");
  }
  next();
};

export function createRequestExecutionRouter(options: RouterOptions = {}) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: options.limit ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.authUser?.id ?? "unauthenticated",
    handler: (_req, _res, next) => next(new ApiError(429, "RATE_LIMITED", "Request execution is rate limited. Try again later.")),
  });
  const handler = options.execute ? createExecuteRequestController(options.execute) : executeRequest;

  router.post(
    "/execute",
    options.authenticate ?? requireAuth,
    requireTrustedOrigin,
    limiter,
    express.json({ limit: "4mb" }),
    handler,
  );
  return router;
}

export default createRequestExecutionRouter({ execute: executeOutboundRequest });
