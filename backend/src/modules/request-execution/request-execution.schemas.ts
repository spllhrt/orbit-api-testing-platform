import { validateHeaderName, validateHeaderValue } from "node:http";
import { z } from "zod";
import { HTTP_METHODS } from "./request-execution.types.js";

export const MAX_REQUEST_BODY_BYTES = 512 * 1024;
export const MAX_HEADER_BYTES = 32 * 1024;
const BLOCKED_HEADERS = new Set([
  "connection", "content-length", "expect", "host", "http2-settings", "keep-alive",
  "proxy-authorization", "proxy-connection", "te", "trailer", "transfer-encoding", "upgrade",
  "forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto",
]);

export const executeRequestSchema = z.object({
  url: z.string().trim().min(1).max(2048).superRefine((value, context) => {
    try {
      const target = new URL(value);
      if ((target.protocol !== "http:" && target.protocol !== "https:") || !target.hostname || target.username || target.password) {
        context.addIssue({ code: "custom", message: "Only HTTP and HTTPS URLs without embedded credentials are allowed." });
      }
    } catch {
      context.addIssue({ code: "custom", message: "Enter a valid absolute HTTP or HTTPS URL." });
    }
  }),
  method: z.enum(HTTP_METHODS),
  headers: z.record(z.string(), z.string()).default({}),
  body: z.string().optional(),
}).strict().superRefine((input, context) => {
  if (input.body !== undefined && Buffer.byteLength(input.body, "utf8") > MAX_REQUEST_BODY_BYTES) {
    context.addIssue({ code: "custom", path: ["body"], message: "Request body exceeds the 512 KiB limit." });
  }
  if (input.body !== undefined && (input.method === "GET" || input.method === "DELETE")) {
    context.addIssue({ code: "custom", path: ["body"], message: `${input.method} requests cannot include a body.` });
  }

  let headerBytes = 0;
  const names = new Set<string>();
  for (const [name, value] of Object.entries(input.headers)) {
    const normalizedName = name.toLowerCase();
    try {
      validateHeaderName(name);
      validateHeaderValue(name, value);
    } catch {
      context.addIssue({ code: "custom", path: ["headers", name], message: "Header name or value is invalid." });
    }
    if (names.has(normalizedName)) {
      context.addIssue({ code: "custom", path: ["headers", name], message: "Header names must be unique, ignoring case." });
    }
    names.add(normalizedName);
    if (BLOCKED_HEADERS.has(normalizedName) || normalizedName.startsWith("proxy-") || normalizedName.startsWith("sec-")) {
      context.addIssue({ code: "custom", path: ["headers", name], message: "This transport-controlled header is not allowed." });
    }
    headerBytes += Buffer.byteLength(name, "utf8") + Buffer.byteLength(value, "utf8");
  }
  if (Object.keys(input.headers).length > 100 || headerBytes > MAX_HEADER_BYTES) {
    context.addIssue({ code: "custom", path: ["headers"], message: "Request headers exceed the configured limits." });
  }
});

export type ExecuteRequestPayload = z.infer<typeof executeRequestSchema>;
