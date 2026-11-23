import type { HttpMethod } from "../request-execution/request-execution.types.js";

export type CollectionInput = {
  name: string;
  description?: string | null;
};

export type SavedRequestInput = {
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: string;
};

export type CollectionUpdateInput = Partial<CollectionInput>;
export type SavedRequestUpdateInput = Partial<SavedRequestInput>;
