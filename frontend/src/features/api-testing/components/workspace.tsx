"use client";

import { useCallback, useState } from "react";
import { ApiRequestError, ApiRequestTimeoutError, type ApiFieldError } from "@/services/api-client";
import { executeApiRequest } from "../api-testing.api";
import type { ApiResponseDetails, ExecuteRequestPayload, HttpMethod, RequestKeyValue } from "../api-testing.types";
import { CollectionsSidebar } from "@/features/collections/components/collections-sidebar";
import { createSavedRequest, updateSavedRequest } from "@/features/collections/collections.api";
import type { CollectionSummary, SavedRequestSummary } from "@/features/collections/collections.types";
import { SaveRequestDialog } from "@/features/collections/components/save-request-dialog";
import { RequestEditor } from "./request-editor";
import { ResponseViewer } from "./response-viewer";

type RequestFailure = { message: string; details?: ApiFieldError[] };

function makeRows(): RequestKeyValue[] {
  return [{ id: 0, key: "", value: "" }];
}

function makeEditorSnapshot(
  method: HttpMethod,
  url: string,
  params: RequestKeyValue[],
  headers: RequestKeyValue[],
  body: string,
  name: string,
): string {
  return JSON.stringify({
    method,
    url,
    params: params.map(({ key, value }) => [key, value]),
    headers: headers.map(({ key, value }) => [key, value]),
    body,
    name,
  });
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
  const [requestName, setRequestName] = useState("");
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [savedEditorSnapshot, setSavedEditorSnapshot] = useState(() =>
    makeEditorSnapshot("GET", "", makeRows(), makeRows(), "", ""),
  );
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [collectionsFailed, setCollectionsFailed] = useState(false);
  const [selectedSavedRequest, setSelectedSavedRequest] = useState<{ collectionId: string; requestId: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [saveDialogError, setSaveDialogError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [collectionRefresh, setCollectionRefresh] = useState<{ collectionId: string; revision: number } | null>(null);
  const currentEditorSnapshot = makeEditorSnapshot(method, url, params, headers, body, requestName);
  const hasUnsavedChanges = currentEditorSnapshot !== savedEditorSnapshot;

  const handleCollectionsStateChange = useCallback((items: CollectionSummary[], loading: boolean, failed: boolean) => {
    setCollections(items);
    setCollectionsLoading(loading);
    setCollectionsFailed(failed);
    setSelectedSavedRequest((current) => current && !items.some((collection) => collection.id === current.collectionId) ? null : current);
    setSelectedCollectionId((current) => current && !items.some((collection) => collection.id === current) ? null : current);
  }, []);

  function makeSavePayload(): ExecuteRequestPayload | null {
    try {
      return buildRequest(method, url, params, headers, body);
    } catch (error) {
      setSaveFeedback({ type: "error", message: error instanceof Error ? error.message : "Check the request details and try again." });
      return null;
    }
  }

  async function persistSavedRequest(collectionId: string, isUpdate: boolean) {
    const payload = makeSavePayload();
    if (!payload) return;
    const name = requestName.trim();
    if (!name) {
      setSaveFeedback({ type: "error", message: "Enter a name for this request before saving." });
      return;
    }

    setIsSaving(true);
    setSaveDialogError(null);
    setSaveFeedback(null);
    try {
      const saved = isUpdate && selectedSavedRequest
        ? await updateSavedRequest(collectionId, selectedSavedRequest.requestId, {
            name,
            ...payload,
            body: payload.body ?? null,
          })
        : await createSavedRequest(collectionId, { name, ...payload });
      setSelectedSavedRequest({ collectionId, requestId: saved.id });
      setSelectedCollectionId(collectionId);
      setRequestName(saved.name);
      setSavedEditorSnapshot(makeEditorSnapshot(method, url, params, headers, body, saved.name));
      setIsSaveDialogOpen(false);
      setSaveFeedback({ type: "success", message: isUpdate ? "Saved request updated." : "Request saved to collection." });
      setCollectionRefresh((current) => ({ collectionId, revision: (current?.revision ?? 0) + 1 }));
    } catch (error) {
      const message = error instanceof ApiRequestError && error.status === 401
        ? "Your session has expired. Sign in again to save requests."
        : error instanceof Error ? error.message : "Could not save this request. Try again.";
      if (isUpdate) setSaveFeedback({ type: "error", message });
      else setSaveDialogError(message);
    } finally {
      setIsSaving(false);
    }
  }

  function handleSaveClick() {
    setSaveFeedback(null);
    if (selectedSavedRequest) {
      void persistSavedRequest(selectedSavedRequest.collectionId, true);
      return;
    }
    if (collectionsLoading) {
      setSaveFeedback({ type: "error", message: "Collections are still loading. Try again in a moment." });
      return;
    }
    if (collectionsFailed) {
      setSaveFeedback({ type: "error", message: "Could not load your collections. Retry from the sidebar before saving." });
      return;
    }
    if (!makeSavePayload()) return;
    if (!requestName.trim()) {
      setSaveFeedback({ type: "error", message: "Enter a name for this request before saving." });
      return;
    }
    setSaveDialogError(null);
    setIsSaveDialogOpen(true);
  }

  function handleLoadSavedRequest(_collection: CollectionSummary, saved: SavedRequestSummary) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(saved.url);
    } catch {
      setSaveFeedback({ type: "error", message: "This saved request has an invalid URL and could not be loaded." });
      return;
    }
    const loadedParams = Array.from(parsedUrl.searchParams.entries()).map(([key, value], id) => ({ id, key, value }));
    parsedUrl.search = "";
    const loadedHeaders = Object.entries(saved.headers ?? {}).map(([key, value], id) => ({ id, key, value }));
    const editorUrl = parsedUrl.toString();
    const paramRows = loadedParams.length ? loadedParams : makeRows();
    const headerRows = loadedHeaders.length ? loadedHeaders : makeRows();
    setMethod(saved.method);
    setUrl(editorUrl);
    setParams(paramRows);
    setHeaders(headerRows);
    setBody(saved.body ?? "");
    setRequestName(saved.name);
    setSelectedSavedRequest({ collectionId: saved.collectionId, requestId: saved.id });
    setSelectedCollectionId(saved.collectionId);
    setSavedEditorSnapshot(makeEditorSnapshot(saved.method, editorUrl, paramRows, headerRows, saved.body ?? "", saved.name));
    setResponse(null);
    setRequestError(null);
    setSaveFeedback({ type: "success", message: `Loaded “${saved.name}” into the editor.` });
  }

  function handleNewRequest() {
    if (isSaving || isSending) return;
    if (hasUnsavedChanges && !window.confirm("Discard the unsaved editor changes and start a new request? The saved request will remain unchanged.")) {
      return;
    }

    const emptyParams = makeRows();
    const emptyHeaders = makeRows();
    setMethod("GET");
    setUrl("");
    setParams(emptyParams);
    setHeaders(emptyHeaders);
    setBody("");
    setRequestName("");
    setSelectedSavedRequest(null);
    setSavedEditorSnapshot(makeEditorSnapshot("GET", "", emptyParams, emptyHeaders, "", ""));
    setResponse(null);
    setRequestError(null);
    setSaveFeedback(null);
    setSaveDialogError(null);
  }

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
        <CollectionsSidebar
          onSelectSavedRequest={handleLoadSavedRequest}
          onCollectionsStateChange={handleCollectionsStateChange}
          refreshEvent={collectionRefresh}
        />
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
          requestName={requestName}
          onRequestNameChange={setRequestName}
          hasUnsavedChanges={hasUnsavedChanges}
          onNewRequest={handleNewRequest}
          isSending={isSending}
          isSaving={isSaving}
          saveLabel={selectedSavedRequest ? "Update saved" : "Save new"}
          saveFeedback={saveFeedback}
          onSend={() => void handleSend()}
          onSave={handleSaveClick}
        />
        <ResponseViewer response={response} isLoading={isSending} error={requestError} />
      </section>
      {isSaveDialogOpen && (
        <SaveRequestDialog
          requestName={requestName.trim() || "Untitled request"}
          collections={collections}
          preferredCollectionId={selectedCollectionId}
          isSaving={isSaving}
          error={saveDialogError}
          onClose={() => { if (!isSaving) setIsSaveDialogOpen(false); }}
          onSave={(collectionId) => void persistSavedRequest(collectionId, false)}
        />
      )}
    </main>
  );
}
