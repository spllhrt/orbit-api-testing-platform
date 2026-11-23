"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { HTTP_METHODS, type HttpMethod, type RequestKeyValue } from "../api-testing.types";

type RequestTab = "Params" | "Headers" | "Body";

type RequestEditorProps = {
  method: HttpMethod;
  onMethodChange: (method: HttpMethod) => void;
  url: string;
  onUrlChange: (url: string) => void;
  params: RequestKeyValue[];
  setParams: Dispatch<SetStateAction<RequestKeyValue[]>>;
  headers: RequestKeyValue[];
  setHeaders: Dispatch<SetStateAction<RequestKeyValue[]>>;
  body: string;
  onBodyChange: (body: string) => void;
  requestName: string;
  onRequestNameChange: (name: string) => void;
  hasUnsavedChanges: boolean;
  onNewRequest: () => void;
  isSending: boolean;
  isSaving: boolean;
  saveLabel: string;
  saveFeedback: { type: "success" | "error"; message: string } | null;
  onSend: () => void;
  onSave: () => void;
};

const sensitiveName = /(authorization|cookie|token|secret|api[-_]?key|password)/i;

function KeyValueRows({
  label,
  rows,
  setRows,
  sensitiveValues = false,
}: {
  label: string;
  rows: RequestKeyValue[];
  setRows: Dispatch<SetStateAction<RequestKeyValue[]>>;
  sensitiveValues?: boolean;
}) {
  const nextId = useRef(1);
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());

  function updateRow(id: number, field: "key" | "value", value: string) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, [field]: value } : row));
  }

  function addRow() {
    const id = nextId.current++;
    setRows((current) => [...current, { id, key: "", value: "" }]);
  }

  function removeRow(id: number) {
    setRows((current) => current.filter((row) => row.id !== id));
    setRevealed((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  return (
    <div className="request-fields" aria-label={`${label} editor`}>
      <div className="key-value-heading"><span>{label === "Params" ? "PARAMETER" : "HEADER"}</span><span>VALUE</span><span aria-hidden="true" /></div>
      {rows.map((row) => {
        const isSensitive = sensitiveValues && sensitiveName.test(row.key);
        const isRevealed = revealed.has(row.id);
        return (
          <div className="key-value-row" key={row.id}>
            <input
              aria-label={`${label} name`}
              autoComplete="off"
              placeholder={label === "Params" ? "key" : "Header-Name"}
              value={row.key}
              onChange={(event) => updateRow(row.id, "key", event.target.value)}
            />
            <div className="key-value-input-wrap">
              <input
                aria-label={`${label} value`}
                autoComplete="off"
                placeholder="value"
                type={isSensitive && !isRevealed ? "password" : "text"}
                value={row.value}
                onChange={(event) => updateRow(row.id, "value", event.target.value)}
              />
              {isSensitive && <button className="credential-toggle" type="button" onClick={() => setRevealed((current) => {
                const next = new Set(current);
                if (next.has(row.id)) next.delete(row.id);
                else next.add(row.id);
                return next;
              })}>{isRevealed ? "Hide" : "Show"}</button>}
            </div>
            <button className="remove-row-button" type="button" aria-label={`Remove ${label.toLowerCase()} row`} onClick={() => removeRow(row.id)}>×</button>
          </div>
        );
      })}
      <button className="request-add-row" type="button" onClick={addRow}>+ Add {label === "Params" ? "parameter" : "header"}</button>
    </div>
  );
}

export function RequestEditor({
  method, onMethodChange, url, onUrlChange, params, setParams, headers, setHeaders,
  body, onBodyChange, requestName, onRequestNameChange, hasUnsavedChanges, onNewRequest, isSending, isSaving,
  saveLabel, saveFeedback, onSend, onSave,
}: RequestEditorProps) {
  const [tab, setTab] = useState<RequestTab>("Params");

  return (
    <div className="request-panel">
      <div className="panel-title">
        <div><span className="panel-kicker">REQUEST</span><h2>New request</h2></div>
        <div className="request-heading-actions">
          <button
            type="button"
            className="new-request-button"
            onClick={onNewRequest}
            disabled={isSending || isSaving}
            aria-label={hasUnsavedChanges ? "New Request; current editor has unsaved changes" : "New Request"}
          >
            + New Request{hasUnsavedChanges ? " (unsaved)" : ""}
          </button>
          <span className="coming-badge request-ready-badge">LIVE EXECUTION</span>
        </div>
      </div>
      <div className="request-name-row">
        <label htmlFor="request-name">REQUEST NAME</label>
        <input
          id="request-name"
          value={requestName}
          maxLength={100}
          onChange={(event) => onRequestNameChange(event.target.value)}
          placeholder="Untitled request"
        />
        <button type="button" className="request-save-button" onClick={onSave} disabled={isSaving}>
          {isSaving ? "Saving…" : saveLabel}
        </button>
      </div>
      {saveFeedback && (
        <p className={`request-save-feedback request-save-${saveFeedback.type}`} role={saveFeedback.type === "error" ? "alert" : "status"}>
          {saveFeedback.message}
        </p>
      )}
      <form className="request-bar" onSubmit={(event) => { event.preventDefault(); onSend(); }}>
        <select aria-label="HTTP method" value={method} onChange={(event) => onMethodChange(event.target.value as HttpMethod)}>
          {HTTP_METHODS.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <input aria-label="Request URL" autoComplete="url" placeholder="https://api.example.com/endpoint" value={url} onChange={(event) => onUrlChange(event.target.value)} />
        <button type="submit" disabled={isSending} aria-busy={isSending}>
          {isSending ? <><span className="send-spinner" aria-hidden="true" />Sending</> : <>Send <span aria-hidden="true">↗</span></>}
        </button>
      </form>
      <div className="request-tabs" role="tablist" aria-label="Request configuration">
        {(["Params", "Headers", "Body"] as const).map((item) => (
          <button type="button" key={item} role="tab" aria-selected={tab === item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>
        ))}
      </div>
      {tab === "Params" && <KeyValueRows label="Params" rows={params} setRows={setParams} />}
      {tab === "Headers" && <KeyValueRows label="Headers" rows={headers} setRows={setHeaders} sensitiveValues />}
      {tab === "Body" && (
        <div className="request-body-editor">
          <label htmlFor="request-body">RAW REQUEST BODY</label>
          <textarea id="request-body" spellCheck={false} placeholder={'{\n  "name": "Orbit"\n}'} value={body} onChange={(event) => onBodyChange(event.target.value)} />
          <span>Maximum request body: 512 KiB. GET and DELETE requests do not accept a body.</span>
        </div>
      )}
      <p className="send-note"><span>i</span> Requests are sent from Orbit&apos;s backend. Target credentials are sent only in the headers you provide.</p>
    </div>
  );
}
