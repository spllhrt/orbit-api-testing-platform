"use client";

import { useState, type FormEvent } from "react";
import type { CollectionSummary } from "../collections.types";

type SaveRequestDialogProps = {
  requestName: string;
  collections: CollectionSummary[];
  preferredCollectionId: string | null;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (collectionId: string) => void;
};

export function SaveRequestDialog({
  requestName,
  collections,
  preferredCollectionId,
  isSaving,
  error,
  onClose,
  onSave,
}: SaveRequestDialogProps) {
  const [collectionId, setCollectionId] = useState(() =>
    collections.some((collection) => collection.id === preferredCollectionId)
      ? preferredCollectionId ?? ""
      : collections[0]?.id ?? "",
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (collectionId) onSave(collectionId);
  }

  return (
    <div className="collection-dialog-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !isSaving) onClose();
    }}>
      <section className="collection-dialog" role="dialog" aria-modal="true" aria-labelledby="save-request-title">
        <div className="collection-dialog-heading">
          <span className="panel-kicker">SAVED REQUEST</span>
          <button type="button" className="collection-dialog-close" aria-label="Close dialog" onClick={onClose} disabled={isSaving}>×</button>
        </div>
        <h2 id="save-request-title">Choose a collection</h2>
        <p className="collection-dialog-copy">Save <strong>{requestName}</strong> in one of your collections.</p>
        {collections.length === 0 ? (
          <p className="collection-dialog-copy">There are no collections available. Create a collection from the sidebar first.</p>
        ) : (
          <form onSubmit={submit}>
            <label className="collection-dialog-label" htmlFor="save-request-collection">COLLECTION</label>
            <select
              id="save-request-collection"
              className="collection-dialog-input collection-dialog-select"
              value={collectionId}
              onChange={(event) => setCollectionId(event.target.value)}
              disabled={isSaving}
            >
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>{collection.name}</option>
              ))}
            </select>
            {error && <p className="collection-dialog-error" role="alert">{error}</p>}
            <div className="collection-dialog-footer">
              <button type="button" className="collection-secondary-button" onClick={onClose} disabled={isSaving}>Cancel</button>
              <button type="submit" className="collection-primary-button" disabled={isSaving || !collectionId}>
                {isSaving ? "Saving…" : "Save request"}
              </button>
            </div>
          </form>
        )}
        {collections.length === 0 && error && <p className="collection-dialog-error" role="alert">{error}</p>}
        {collections.length === 0 && (
          <div className="collection-dialog-footer">
            <button type="button" className="collection-secondary-button" onClick={onClose} disabled={isSaving}>Close</button>
          </div>
        )}
      </section>
    </div>
  );
}
