"use client";

import { useState } from "react";
import { ApiRequestError, ApiRequestTimeoutError, type ApiFieldError } from "@/services/api-client";
import { executeApiRequest } from "../api-testing.api";
import type { ApiResponseDetails, ExecuteRequestPayload, HttpMethod, RequestKeyValue } from "../api-testing.types";
import { RequestEditor } from "./request-editor";
import { ResponseViewer } from "./response-viewer";

type RequestFailure = { message: string; details?: ApiFieldError[] };

function makeRows(): RequestKeyValue[] {
  return [{ id: 0, key: "", value: "" }];
}

function getRequestFailure(error: unknown): RequestFailure {
  if (error instanceof ApiRequestTimeoutError) {
    return { message: "Orbit could not reach its API server before the request timed out. Please try again." };
  }
  if (error instanceof ApiRequestError) {
    const messages: Record<string, string> = {
      UNAUTHENTICATED: "Your session has expired. Sign in again to send requests.",
      CSRF_REJECTED: "Orbit could not verify this request's origin. Refresh the workspace and try again.",
      VALIDATION_ERROR: "Review the request details and try again.",
      INVALID_URL: "Enter a valid absolute HTTP or HTTPS URL without embedded credentials.",
      TARGET_ADDRESS_BLOCKED: "Orbit blocked this target because it resolves to a private or restricted network.",
      UPSTREAM_TIMEOUT: "The target API did not respond within 15 seconds.",
      UPSTREAM_RESPONSE_TOO_LARGE: "The target response exceeded Orbit's 1 MiB response limit.",
      UPSTREAM_REQUEST_FAILED: "Orbit could not connect to the target API.",
      RATE_LIMITED: "You've sent requests too quickly. Wait a moment and try again.",
      REQUEST_CONCURRENCY_LIMIT: "Too many requests are running. Wait for one to finish and try again.",
    };
    return {
      message: messages[error.code ?? ""] ?? error.message,
      details: error.details,
    };
  }
  if (error instanceof Error) return { message: error.message };
  return { message: "An unexpected error occurred while sending the request." };
}

function buildRequest(
  method: HttpMethod,
  urlText: string,
  paramRows: RequestKeyValue[],
  headerRows: RequestKeyValue[],
  body: string,
): ExecuteRequestPayload {
  let target: URL;
  try { target = new URL(urlText.trim()); }
  catch { throw new Error("Enter a valid absolute HTTP or HTTPS URL."); }
  if ((target.protocol !== "http:" && target.protocol !== "https:") || !target.hostname || target.username || target.password) {
    throw new Error("Use an HTTP or HTTPS URL without a username or password in the address.");
  }

  for (const row of paramRows) {
    if (row.key.trim()) target.searchParams.append(row.key.trim(), row.value);
  }

  const headers: Record<string, string> = {};
  const normalizedNames = new Set<string>();
  for (const row of headerRows) {
    const name = row.key.trim();
    if (!name) {
      if (row.value) throw new Error("Give each request header a name or remove its value.");
      continue;
    }
    if (normalizedNames.has(name.toLowerCase())) throw new Error("Request header names must be unique, ignoring letter case.");
    normalizedNames.add(name.toLowerCase());
    headers[name] = row.value;
  }

  if ((method === "GET" || method === "DELETE") && body.length > 0) {
    throw new Error(`${method} requests cannot include a body. Clear the Body tab to continue.`);
  }

  return {
    url: target.toString(),
    method,
    headers,
    ...(body.length > 0 ? { body } : {}),
  };
}

export function Workspace({ user }: { user: { username: string; email: string } }) {
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [params, setParams] = useState<RequestKeyValue[]>(makeRows);
  const [headers, setHeaders] = useState<RequestKeyValue[]>(makeRows);
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [response, setResponse] = useState<ApiResponseDetails | null>(null);
  const [requestError, setRequestError] = useState<RequestFailure | null>(null);

  async function handleSend() {
    setRequestError(null);
    setResponse(null);
    let payload: ExecuteRequestPayload;
    try {
      payload = buildRequest(method, url, params, headers, body);
    } catch (error) {
      setRequestError(getRequestFailure(error));
      return;
    }

    setIsSending(true);
    try {
      setResponse(await executeApiRequest(payload));
    } catch (error) {
      setRequestError(getRequestFailure(error));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <main className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-label">YOUR WORKSPACE</div>
        <div className="workspace-user">
          <span className="avatar-mark">{user.username.slice(0, 1).toUpperCase()}</span>
          <span><b>{user.username}</b><small>{user.email}</small></span>
          <span className="chevron">⌄</span>
        </div>
        <div className="sidebar-section"><span className="sidebar-title">COLLECTIONS</span><p className="sidebar-empty">No collections yet</p><p className="sidebar-hint">Collections are coming soon.</p></div>
        <div className="sidebar-section saved-section"><span className="sidebar-title">SAVED REQUESTS</span><p className="sidebar-empty">Nothing saved yet</p></div>
        <div className="sidebar-bottom"><span className="workspace-indicator" />Private workspace</div>
      </aside>
      <section className="workspace-main">
        <header className="workspace-heading">
          <div><p className="eyebrow">PRIVATE WORKSPACE</p><h1>Request workspace</h1><p>Build and inspect API requests in one focused space.</p></div>
          <div className="user-pill"><span className="avatar-mark">{user.username.slice(0, 1).toUpperCase()}</span><span>{user.username}</span></div>
        </header>
        <RequestEditor
          method={method}
          onMethodChange={setMethod}
          url={url}
          onUrlChange={setUrl}
          params={params}
          setParams={setParams}
          headers={headers}
          setHeaders={setHeaders}
          body={body}
          onBodyChange={setBody}
          isSending={isSending}
          onSend={() => void handleSend()}
        />
        <ResponseViewer response={response} isLoading={isSending} error={requestError} />
      </section>
    </main>
  );
}
