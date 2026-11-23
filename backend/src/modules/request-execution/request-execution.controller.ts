import type { Request, Response } from "express";
import { ApiError } from "../../utils/api-error.js";
import { executeRequestSchema } from "./request-execution.schemas.js";
import { executeOutboundRequest } from "./request-execution.service.js";
import type { ExecuteRequestInput, ExecuteRequestResult } from "./request-execution.types.js";

type RequestExecutor = (userId: string, input: ExecuteRequestInput) => Promise<ExecuteRequestResult>;

export function createExecuteRequestController(executor: RequestExecutor = executeOutboundRequest) {
  return async function executeRequest(req: Request, res: Response): Promise<void> {
    if (!req.authUser) throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");

    const parsed = executeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Check the request method, URL, headers, and body.",
        parsed.error.issues.map((issue) => ({
          field: issue.path.map(String).join("."),
          message: issue.message,
        })),
      );
    }

    const result = await executor(req.authUser.id, parsed.data);
    res.status(200).json({ success: true, data: result });
  };
}

export const executeRequest = createExecuteRequestController();
