import { apiRequest } from "@/services/api-client";
import type {
  CollectionDetails,
  CollectionSummary,
  CreateCollectionInput,
  SavedRequestSummary,
  SavedRequestInput,
  UpdateCollectionInput,
  UpdateSavedRequestInput,
} from "./collections.types";

type ApiEnvelope<T> = {
  success: true;
  data: T;
};

export async function listCollections(): Promise<CollectionSummary[]> {
  const response = await apiRequest<ApiEnvelope<CollectionSummary[]>>("/api/collections");
  return response.data;
}

export async function getCollection(collectionId: string): Promise<CollectionDetails> {
  const response = await apiRequest<ApiEnvelope<CollectionDetails>>(
    `/api/collections/${encodeURIComponent(collectionId)}`,
  );
  return response.data;
}

export async function createCollection(input: CreateCollectionInput): Promise<CollectionSummary> {
  const response = await apiRequest<ApiEnvelope<CollectionSummary>>("/api/collections", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function renameCollection(
  collectionId: string,
  input: UpdateCollectionInput,
): Promise<CollectionSummary> {
  const response = await apiRequest<ApiEnvelope<CollectionSummary>>(
    `/api/collections/${encodeURIComponent(collectionId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return response.data;
}

export async function deleteCollection(collectionId: string): Promise<void> {
  await apiRequest<ApiEnvelope<{ deleted: true }>>(
    `/api/collections/${encodeURIComponent(collectionId)}`,
    { method: "DELETE" },
  );
}

export async function createSavedRequest(
  collectionId: string,
  input: SavedRequestInput,
): Promise<SavedRequestSummary> {
  const response = await apiRequest<ApiEnvelope<SavedRequestSummary>>(
    `/api/collections/${encodeURIComponent(collectionId)}/requests`,
    { method: "POST", body: JSON.stringify(input) },
  );
  return response.data;
}

export async function updateSavedRequest(
  collectionId: string,
  requestId: string,
  input: UpdateSavedRequestInput,
): Promise<SavedRequestSummary> {
  const response = await apiRequest<ApiEnvelope<SavedRequestSummary>>(
    `/api/collections/${encodeURIComponent(collectionId)}/requests/${encodeURIComponent(requestId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return response.data;
}
