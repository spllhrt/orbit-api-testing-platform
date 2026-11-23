"use client";

import { useEffect, useRef, useState } from "react";
import { ApiRequestError } from "@/services/api-client";
import {
  createCollection,
  deleteCollection,
  getCollection,
  listCollections,
  renameCollection,
} from "../collections.api";
import type { CollectionDetails, CollectionSummary, SavedRequestSummary } from "../collections.types";
import { CollectionDialog, type CollectionDialogState } from "./collection-dialog";

type LoadState = "loading" | "ready" | "error";

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 401) return "Your session has expired. Sign in again to manage collections.";
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function countRequests(collection: CollectionSummary): number {
  return collection._count?.requests ?? 0;
}

function RequestRows({
  collection,
  requests,
  onSelect,
}: {
  collection: CollectionSummary;
  requests: SavedRequestSummary[];
  onSelect: (collection: CollectionSummary, request: SavedRequestSummary) => void;
}) {
  if (requests.length === 0) {
    return <p className="collection-request-empty">No saved requests yet.</p>;
  }

  return (
    <ul className="collection-request-list">
      {requests.map((request) => (
        <li key={request.id}>
          <button
            type="button"
            className="collection-request-row"
            aria-label={`Load saved request ${request.name}`}
            onClick={() => onSelect(collection, request)}
          >
          <span className={`collection-method collection-method-${request.method.toLowerCase()}`}>{request.method}</span>
          <span className="collection-request-name">{request.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CollectionsSidebar({
  onSelectSavedRequest,
  onCollectionsStateChange,
  refreshEvent,
}: {
  onSelectSavedRequest: (collection: CollectionSummary, request: SavedRequestSummary) => void;
  onCollectionsStateChange: (items: CollectionSummary[], loading: boolean, failed: boolean) => void;
  refreshEvent: { collectionId: string; revision: number } | null;
}) {
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const collectionsRef = useRef(collections);
  collectionsRef.current = collections;
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [listError, setListError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [collectionDetails, setCollectionDetails] = useState<Record<string, CollectionDetails>>({});
  const [loadingRequests, setLoadingRequests] = useState<Set<string>>(() => new Set());
  const [requestErrors, setRequestErrors] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<CollectionDialogState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCollections()
      .then((items) => {
        if (!active) return;
        setCollections(items);
        setLoadState("ready");
        onCollectionsStateChange(items, false, false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setListError(getErrorMessage(error));
        setLoadState("error");
        onCollectionsStateChange([], false, true);
      });
    return () => { active = false; };
  }, [onCollectionsStateChange]);

  useEffect(() => {
    if (!refreshEvent) return;
    const event = refreshEvent;
    let active = true;
    setExpandedIds((current) => new Set(current).add(event.collectionId));
    setLoadingRequests((current) => new Set(current).add(event.collectionId));
    Promise.all([listCollections(), getCollection(event.collectionId)])
      .then(([items, detail]) => {
        if (!active) return;
        setCollections(items);
        setLoadState("ready");
        setListError(null);
        setCollectionDetails((current) => ({ ...current, [detail.id]: detail }));
        onCollectionsStateChange(items, false, false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = getErrorMessage(error);
        setListError(message);
        setLoadState("error");
        setRequestErrors((current) => ({ ...current, [event.collectionId]: message }));
        onCollectionsStateChange(collectionsRef.current, false, true);
      })
      .finally(() => {
        if (!active) return;
        setLoadingRequests((current) => {
          const next = new Set(current);
          next.delete(event.collectionId);
          return next;
        });
      });
    return () => { active = false; };
  }, [refreshEvent, onCollectionsStateChange]);

  async function refreshCollections() {
    setLoadState("loading");
    setListError(null);
    onCollectionsStateChange(collections, true, false);
    try {
      const items = await listCollections();
      setCollections(items);
      setLoadState("ready");
      onCollectionsStateChange(items, false, false);
    } catch (error) {
      setListError(getErrorMessage(error));
      setLoadState("error");
      onCollectionsStateChange(collections, false, true);
    }
  }

  async function expandCollection(collectionId: string) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(collectionId)) next.delete(collectionId);
      else next.add(collectionId);
      return next;
    });

    if (expandedIds.has(collectionId) || collectionDetails[collectionId]) return;
    setLoadingRequests((current) => new Set(current).add(collectionId));
    setRequestErrors((current) => ({ ...current, [collectionId]: "" }));
    try {
      const detail = await getCollection(collectionId);
      setCollectionDetails((current) => ({ ...current, [collectionId]: detail }));
    } catch (error) {
      setRequestErrors((current) => ({ ...current, [collectionId]: getErrorMessage(error) }));
    } finally {
      setLoadingRequests((current) => {
        const next = new Set(current);
        next.delete(collectionId);
        return next;
      });
    }
  }

  async function submitDialogName(name: string) {
    if (!dialog || dialog.type === "delete" || !name) return;
    setIsSubmitting(true);
    setDialogError(null);
    try {
      if (dialog.type === "create") await createCollection({ name });
      else await renameCollection(dialog.collection.id, { name });
      setDialog(null);
      await refreshCollections();
    } catch (error) {
      setDialogError(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!dialog || dialog.type !== "delete") return;
    const collectionId = dialog.collection.id;
    setIsSubmitting(true);
    setDialogError(null);
    try {
      await deleteCollection(collectionId);
      setExpandedIds((current) => {
        const next = new Set(current);
        next.delete(collectionId);
        return next;
      });
      setCollectionDetails((current) => {
        const next = { ...current };
        delete next[collectionId];
        return next;
      });
      setDialog(null);
      await refreshCollections();
    } catch (error) {
      setDialogError(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function openDialog(state: CollectionDialogState) {
    setDialogError(null);
    setDialog(state);
  }

  function retryList() {
    void refreshCollections();
  }

  function retryRequests(collectionId: string) {
    setCollectionDetails((current) => {
      const next = { ...current };
      delete next[collectionId];
      return next;
    });
    setExpandedIds((current) => new Set(current).add(collectionId));
    setRequestErrors((current) => ({ ...current, [collectionId]: "" }));
    setLoadingRequests((current) => new Set(current).add(collectionId));
    getCollection(collectionId)
      .then((detail) => setCollectionDetails((current) => ({ ...current, [collectionId]: detail })))
      .catch((error: unknown) => setRequestErrors((current) => ({ ...current, [collectionId]: getErrorMessage(error) })))
      .finally(() => setLoadingRequests((current) => {
        const next = new Set(current);
        next.delete(collectionId);
        return next;
      }));
  }

  return (
    <>
      <section className="sidebar-section collections-section" aria-labelledby="collections-heading">
        <div className="collections-heading-row">
          <span className="sidebar-title" id="collections-heading">COLLECTIONS</span>
          <button type="button" className="collection-add-button" aria-label="Create collection" onClick={() => openDialog({ type: "create" })}>+</button>
        </div>

        {loadState === "loading" && <p className="collection-status" aria-live="polite">Loading collections…</p>}
        {loadState === "error" && (
          <div className="collection-inline-error" role="alert">
            <span>{listError}</span>
            <button type="button" onClick={retryList}>Retry</button>
          </div>
        )}
        {loadState === "ready" && collections.length === 0 && (
          <div className="collection-empty-state">
            <p>No collections yet.</p>
            <span>Create one to organize your saved requests.</span>
          </div>
        )}

        {loadState === "ready" && collections.length > 0 && (
          <ul className="collection-list">
            {collections.map((collection) => {
              const isExpanded = expandedIds.has(collection.id);
              const detail = collectionDetails[collection.id];
              const isLoadingRequests = loadingRequests.has(collection.id);
              return (
                <li className="collection-item" key={collection.id}>
                  <div className="collection-row">
                    <button
                      type="button"
                      className="collection-toggle"
                      aria-expanded={isExpanded}
                      aria-controls={`collection-requests-${collection.id}`}
                      onClick={() => void expandCollection(collection.id)}
                    >
                      <span className={`collection-chevron ${isExpanded ? "is-expanded" : ""}`} aria-hidden="true">›</span>
                      <span className="collection-name">{collection.name}</span>
                      <span className="collection-count">{countRequests(collection)}</span>
                    </button>
                    <div className="collection-actions">
                      <button type="button" aria-label={`Rename ${collection.name}`} title="Rename" onClick={() => openDialog({ type: "rename", collection })}>···</button>
                      <button type="button" aria-label={`Delete ${collection.name}`} title="Delete" onClick={() => openDialog({ type: "delete", collection })}>×</button>
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="collection-requests" id={`collection-requests-${collection.id}`}>
                      {isLoadingRequests && <p className="collection-request-status" aria-live="polite">Loading requests…</p>}
                      {!isLoadingRequests && requestErrors[collection.id] && (
                        <div className="collection-request-error" role="alert">
                          <span>{requestErrors[collection.id]}</span>
                          <button type="button" onClick={() => retryRequests(collection.id)}>Retry</button>
                        </div>
                      )}
                      {!isLoadingRequests && !requestErrors[collection.id] && detail && (
                        <RequestRows collection={collection} requests={detail.requests} onSelect={onSelectSavedRequest} />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {dialog && (
        <CollectionDialog
          state={dialog}
          isSubmitting={isSubmitting}
          error={dialogError}
          onClose={() => { if (!isSubmitting) setDialog(null); }}
          onSubmitName={(name) => void submitDialogName(name)}
          onConfirmDelete={() => void confirmDelete()}
        />
      )}
    </>
  );
}
