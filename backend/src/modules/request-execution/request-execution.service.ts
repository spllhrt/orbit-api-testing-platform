import http from "node:http";
import https from "node:https";
import type { IncomingHttpHeaders, RequestOptions } from "node:http";
import { performance } from "node:perf_hooks";
import { ApiError } from "../../utils/api-error.js";
import { resolveAndPinPublicAddress, type PinnedAddress, parseTargetUrl } from "./request-execution.security.js";
import { MAX_REQUEST_BODY_BYTES } from "./request-execution.schemas.js";
import type { ExecuteRequestInput, ExecuteRequestResult } from "./request-execution.types.js";

export const REQUEST_TIMEOUT_MS = 15_000;
export const MAX_RESPONSE_BYTES = 1024 * 1024;
export const MAX_GLOBAL_CONCURRENCY = 32;
export const MAX_USER_CONCURRENCY = 2;

type RawResponse = { status: number; headers: IncomingHttpHeaders; body: Buffer };
type Transport = (target: URL, address: PinnedAddress, input: ExecuteRequestInput, signal: AbortSignal) => Promise<RawResponse>;
type ExecutorOptions = { resolver?: (hostname: string) => Promise<PinnedAddress>; transport?: Transport; timeoutMs?: number };

class ResponseTooLargeError extends Error {}

function createPinnedTransport(maxResponseBytes: number): Transport {
  return (target, address, input, signal) => new Promise((resolve, reject) => {
    const requestHeaders = { ...input.headers };
    if (!Object.keys(requestHeaders).some((name) => name.toLowerCase() === "accept-encoding")) {
      requestHeaders["accept-encoding"] = "identity";
    }
    if (input.body !== undefined) requestHeaders["content-length"] = String(Buffer.byteLength(input.body, "utf8"));

    const lookup: NonNullable<RequestOptions["lookup"]> = (_hostname, options, callback) => {
      const pinned = { address: address.address, family: address.family };
      if (typeof options === "object" && options !== null && "all" in options && options.all) {
        callback(null, [pinned]);
      } else {
        callback(null, pinned.address, pinned.family);
      }
    };
    const options: RequestOptions = {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || undefined,
      method: input.method,
      path: `${target.pathname}${target.search}`,
      headers: requestHeaders,
      agent: false,
      lookup,
      signal,
      maxHeaderSize: 16 * 1024,
    };
    const requester = target.protocol === "https:" ? https : http;
    const request = requester.request(target, options, (response) => {
      const declaredLength = Number(response.headers["content-length"]);
      if (Number.isFinite(declaredLength) && declaredLength > maxResponseBytes) {
        request.destroy(new ResponseTooLargeError());
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      response.on("data", (chunk: Buffer | string) => {
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += bytes.length;
        if (totalBytes > maxResponseBytes) {
          request.destroy(new ResponseTooLargeError());
          return;
        }
        chunks.push(bytes);
      });
      response.on("end", () => resolve({
        status: response.statusCode ?? 502,
        headers: response.headers,
        body: Buffer.concat(chunks, totalBytes),
      }));
      response.on("error", reject);
    });
    request.on("error", reject);
    if (input.body !== undefined) request.write(input.body, "utf8");
    request.end();
  });
}

const SAFE_RESPONSE_HEADERS = new Set([
  "content-type", "content-length", "content-encoding", "cache-control", "etag", "last-modified", "retry-after",
]);

function filterResponseHeaders(headers: IncomingHttpHeaders): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    const normalized = name.toLowerCase();
    if (SAFE_RESPONSE_HEADERS.has(normalized) && typeof value === "string") safe[normalized] = value;
  }
  return safe;
}

function formatResponseBody(body: Buffer, headers: IncomingHttpHeaders): Pick<ExecuteRequestResult, "body" | "bodyEncoding"> {
  const contentType = headers["content-type"]?.toString().toLowerCase() ?? "";
  const contentEncoding = headers["content-encoding"]?.toString().toLowerCase() ?? "identity";
  if (contentEncoding !== "identity") return { body: body.toString("base64"), bodyEncoding: "base64" };

  const text = body.toString("utf8");
  if (contentType.includes("json")) {
    try { return { body: JSON.parse(text) as unknown }; }
    catch { return { body: text }; }
  }
  if (contentType.startsWith("text/") || contentType.includes("xml") || contentType.includes("javascript") || contentType.includes("x-www-form-urlencoded")) {
    return { body: text };
  }
  return { body: body.toString("base64"), bodyEncoding: "base64" };
}

function isAddressError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "TARGET_ADDRESS_BLOCKED";
}

export function createRequestExecutor(options: ExecutorOptions = {}) {
  const resolver = options.resolver ?? ((hostname) => resolveAndPinPublicAddress(hostname));
  const transport = options.transport ?? createPinnedTransport(MAX_RESPONSE_BYTES);
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  let activeRequests = 0;
  const activeByUser = new Map<string, number>();

  return async function execute(userId: string, input: ExecuteRequestInput): Promise<ExecuteRequestResult> {
    if (Buffer.byteLength(input.body ?? "", "utf8") > MAX_REQUEST_BODY_BYTES) {
      throw new ApiError(413, "REQUEST_BODY_TOO_LARGE", "Request body exceeds the 512 KiB limit.");
    }
    const userActive = activeByUser.get(userId) ?? 0;
    if (activeRequests >= MAX_GLOBAL_CONCURRENCY || userActive >= MAX_USER_CONCURRENCY) {
      throw new ApiError(429, "REQUEST_CONCURRENCY_LIMIT", "Too many requests are running. Try again shortly.");
    }

    activeRequests += 1;
    activeByUser.set(userId, userActive + 1);
    const startedAt = performance.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new Error("Request timed out.")), timeoutMs);
    try {
      const target = parseTargetUrl(input.url);
      const resolverPromise = resolver(target.hostname);
      const address = await new Promise<PinnedAddress>((resolve, reject) => {
        const onAbort = () => reject(new Error("Request timed out."));
        controller.signal.addEventListener("abort", onAbort, { once: true });
        resolverPromise.then(
          (value) => { controller.signal.removeEventListener("abort", onAbort); resolve(value); },
          (error: unknown) => { controller.signal.removeEventListener("abort", onAbort); reject(error); },
        );
      });
      if (controller.signal.aborted) throw new Error("Request timed out.");
      // The transport's custom lookup returns this validated address directly, so DNS is not consulted again at connect time.
      const raw = await transport(target, address, input, controller.signal);
      if (raw.body.length > MAX_RESPONSE_BYTES) throw new ResponseTooLargeError();

      const body = formatResponseBody(raw.body, raw.headers);
      return {
        status: raw.status,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
        sizeBytes: raw.body.length,
        headers: filterResponseHeaders(raw.headers),
        ...body,
      };
    } catch (error) {
      if (isAddressError(error)) throw error;
      if (error instanceof ApiError) throw error;
      if (error instanceof ResponseTooLargeError) {
        throw new ApiError(502, "UPSTREAM_RESPONSE_TOO_LARGE", "The target response exceeds the 1 MiB limit.");
      }
      if (controller.signal.aborted) {
        throw new ApiError(504, "UPSTREAM_TIMEOUT", "The target did not respond before the 15 second timeout.");
      }
      if (error instanceof Error && error.name === "TypeError" && error.message.includes("Invalid URL")) {
        throw new ApiError(400, "INVALID_URL", "Enter a valid absolute HTTP or HTTPS URL.");
      }
      throw new ApiError(502, "UPSTREAM_REQUEST_FAILED", "The target request could not be completed.");
    } finally {
      clearTimeout(timeout);
      activeRequests -= 1;
      const remainingForUser = (activeByUser.get(userId) ?? 1) - 1;
      if (remainingForUser <= 0) activeByUser.delete(userId);
      else activeByUser.set(userId, remainingForUser);
    }
  };
}

export const executeOutboundRequest = createRequestExecutor();
