"use client";

import { useState, type FormEvent } from "react";
import type { CollectionSummary } from "../collections.types";

export type CollectionDialogState =
  | { type: "create" }
  | { type: "rename"; collection: CollectionSummary }
  | { type: "delete"; collection: CollectionSummary };

type CollectionDialogProps = {
  state: CollectionDialogState;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmitName: (name: string) => void;
  onConfirmDelete: () => void;
};

export function CollectionDialog({
  state,
  isSubmitting,
  error,
  onClose,
  onSubmitName,
  onConfirmDelete,
}: CollectionDialogProps) {
  const initialName = state.type === "rename" ? state.collection.name : "";
  const [name, setName] = useState(initialName);

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmitName(name.trim());
  }

  const isDelete = state.type === "delete";
  const title = state.type === "create"
    ? "New collection"
    : state.type === "rename" ? "Rename collection" : "Delete collection";

  return (
    <div className="collection-dialog-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !isSubmitting) onClose();
    }}>
      <section className="collection-dialog" role="dialog" aria-modal="true" aria-labelledby="collection-dialog-title">
        <div className="collection-dialog-heading">
          <span className="panel-kicker">COLLECTIONS</span>
          <button type="button" className="collection-dialog-close" aria-label="Close dialog" onClick={onClose} disabled={isSubmitting}>×</button>
        </div>
        <h2 id="collection-dialog-title">{title}</h2>

        {isDelete ? (
          <p className="collection-dialog-copy">
            Delete <strong>{state.collection.name}</strong>? Its saved requests will also be deleted.
          </p>
        ) : (
          <form onSubmit={submitName}>
            <label className="collection-dialog-label" htmlFor="collection-name">COLLECTION NAME</label>
            <input
              id="collection-name"
              className="collection-dialog-input"
              autoFocus
              maxLength={100}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. My APIs"
              disabled={isSubmitting}
            />
            <div className="collection-dialog-footer">
              <button type="button" className="collection-secondary-button" onClick={onClose} disabled={isSubmitting}>Cancel</button>
              <button type="submit" className="collection-primary-button" disabled={isSubmitting || !name.trim()}>
                {isSubmitting ? "Saving…" : state.type === "create" ? "Create collection" : "Save changes"}
              </button>
            </div>
          </form>
        )}

        {error && <p className="collection-dialog-error" role="alert">{error}</p>}

        {isDelete && (
          <div className="collection-dialog-footer">
            <button type="button" className="collection-secondary-button" onClick={onClose} disabled={isSubmitting}>Cancel</button>
            <button type="button" className="collection-danger-button" onClick={onConfirmDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting…" : "Delete collection"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
