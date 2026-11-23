export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export type RequestKeyValue = {
  id: number;
  key: string;
  value: string;
};

export type ExecuteRequestPayload = {
  url: string;
  method: HttpMethod;
  headers: Record<string, string>;
  body?: string;
};

export type ApiResponseDetails = {
  status: number;
  durationMs: number;
  sizeBytes: number;
  headers: Record<string, string>;
  body: unknown;
  bodyEncoding?: "base64";
};
