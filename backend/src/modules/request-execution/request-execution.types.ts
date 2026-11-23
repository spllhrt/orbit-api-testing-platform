export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export type ExecuteRequestInput = {
  url: string;
  method: HttpMethod;
  headers: Record<string, string>;
  body?: string;
};

export type ExecuteRequestResult = {
  status: number;
  durationMs: number;
  sizeBytes: number;
  headers: Record<string, string>;
  body: unknown;
  bodyEncoding?: "base64";
};
