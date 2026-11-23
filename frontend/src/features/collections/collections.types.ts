import type { HttpMethod } from "@/features/api-testing/api-testing.types";

export type CollectionSummary = {
  id: string;
  name: string;
  description: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
  _count?: { requests: number };
};

export type SavedRequestSummary = {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body: string | null;
  collectionId: string;
  createdAt: string;
  updatedAt: string;
};

export type CollectionDetails = CollectionSummary & {
  requests: SavedRequestSummary[];
};

export type SavedRequestInput = {
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: string;
};

export type UpdateSavedRequestInput = {
  name?: string;
  method?: HttpMethod;
  url?: string;
  headers?: Record<string, string>;
  body?: string | null;
};

export type CreateCollectionInput = {
  name: string;
};

export type UpdateCollectionInput = {
  name: string;
};
