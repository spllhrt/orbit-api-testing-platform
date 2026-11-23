export type ApiFieldError = {
  field: string;
  message: string;
};

type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: ApiFieldError[];
  };
};

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: ApiFieldError[],
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export class ApiRequestTimeoutError extends Error {
  constructor() {
    super("The request timed out while waiting for the Orbit API server.");
    this.name = "ApiRequestTimeoutError";
  }
}

function getApiUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    throw new Error("The backend API URL is not configured.");
  }
  return apiUrl.replace(/\/+$/, "");
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new ApiRequestTimeoutError();
    }
    throw new Error("Unable to reach the API server. Check your connection and try again.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const errorBody = body as ApiErrorBody | null;
    throw new ApiRequestError(
      errorBody?.error?.message ?? "The request could not be completed.",
      response.status,
      errorBody?.error?.code,
      errorBody?.error?.details,
    );
  }

  return body as T;
}
