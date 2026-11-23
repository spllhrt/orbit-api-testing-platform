"use client";

import { useState } from "react";
import type { ApiFieldError } from "@/services/api-client";
import type { ApiResponseDetails } from "../api-testing.types";

type ResponseViewerProps = {
  response: ApiResponseDetails | null;
  isLoading: boolean;
  error: { message: string; details?: ApiFieldError[] } | null;
};

function formatSize(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatBody(response: ApiResponseDetails): string {
  if (response.bodyEncoding === "base64") {
    return `Binary or compressed response · base64 encoded\n${String(response.body ?? "")}`;
  }
  if (typeof response.body === "string") return response.body;
  try { return JSON.stringify(response.body, null, 2) ?? ""; }
  catch { return String(response.body); }
}

export function ResponseViewer({ response, isLoading, error }: ResponseViewerProps) {
  const [tab, setTab] = useState<"Body" | "Headers">("Body");
  const statusStyle = response
    ? response.status >= 200 && response.status < 300 ? "success" : response.status < 400 ? "redirect" : "failure"
    : "pending";

  return (
    <div className="response-panel">
      <div className="response-heading">
        <div><span className="panel-kicker">RESPONSE</span><h2>Response viewer</h2></div>
        <span className={`response-pending response-state-${statusStyle}`} aria-live="polite">
          {isLoading ? <><span className="send-spinner" aria-hidden="true" /> Request in progress</> : response ? "Request complete" : error ? "Request failed" : "Waiting for a request"}
        </span>
      </div>

      {error && (
        <div className="request-error" role="alert">
          <strong>Could not complete request</strong>
          <span>{error.message}</span>
          {error.details && error.details.length > 0 && (
            <ul>{error.details.map((detail, index) => <li key={`${detail.field}-${index}`}><b>{detail.field || "request"}:</b> {detail.message}</li>)}</ul>
          )}
        </div>
      )}

      <div className="response-meta" aria-label="Response details">
        <span>Status <b className={response ? `status-${statusStyle}` : ""}>{response ? response.status : "—"}</b></span>
        <span>Time <b>{response ? `${response.durationMs} ms` : "—"}</b></span>
        <span>Size <b>{response ? formatSize(response.sizeBytes) : "—"}</b></span>
      </div>
      <div className="response-tabs" role="tablist" aria-label="Response view">
        {(["Body", "Headers"] as const).map((item) => (
          <button key={item} role="tab" type="button" aria-selected={tab === item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>
        ))}
      </div>

      {isLoading ? (
        <div className="response-empty" aria-live="polite"><span className="response-icon"><span className="send-spinner" /></span><strong>Waiting for the target API</strong><span>Orbit will stop waiting after the request timeout.</span></div>
      ) : !response ? (
        <div className="response-empty"><span className="response-icon">{tab === "Body" ? "{ }" : "%"}</span><strong>{error ? "No response received" : "No response to display"}</strong><span>{error ? "Check the message above and adjust the request before trying again." : "The target API response will appear here after you send a request."}</span></div>
      ) : tab === "Headers" ? (
        <div className="response-headers" role="tabpanel" aria-label="Response headers">
          {Object.entries(response.headers).length === 0 ? <p>No safe response headers were returned.</p> : Object.entries(response.headers).map(([name, value]) => (
            <div className="response-header-row" key={name}><b>{name}</b><code>{value}</code></div>
          ))}
        </div>
      ) : (
        <div className="response-body" role="tabpanel" aria-label="Response body"><pre>{formatBody(response)}</pre></div>
      )}
    </div>
  );
}
