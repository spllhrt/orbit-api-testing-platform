import { apiRequest } from "@/services/api-client";
import type { ApiResponseDetails, ExecuteRequestPayload } from "./api-testing.types";

type ExecuteRequestEnvelope = {
  success: true;
  data: ApiResponseDetails;
};

const FRONTEND_TIMEOUT_MS = 20_000;

export async function executeApiRequest(payload: ExecuteRequestPayload): Promise<ApiResponseDetails> {
  const response = await apiRequest<ExecuteRequestEnvelope>("/api/requests/execute", {
    method: "POST",
    headers: { "x-orbit-request": "1" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(FRONTEND_TIMEOUT_MS),
  });
  return response.data;
}
