import type { RequestHandler } from "express";
import { z } from "zod";
import { ApiError } from "../../utils/api-error.js";
import {
  createCollectionSchema,
  createSavedRequestSchema,
  updateCollectionSchema,
  updateSavedRequestSchema,
} from "./collections.schemas.js";
import { collectionsService, type CollectionsService } from "./collections.service.js";

const idSchema = z.string().uuid();

function parsePayload<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Check the submitted collection or request details.",
      result.error.issues.map((issue) => ({
        field: issue.path.map(String).join("."),
        message: issue.message,
      })),
    );
  }
  return result.data;
}

function parseId(input: unknown, field: string): string {
  const result = idSchema.safeParse(input);
  if (!result.success) {
    throw new ApiError(400, "VALIDATION_ERROR", `The ${field} is invalid.`, [{ field, message: "Expected a UUID." }]);
  }
  return result.data;
}

function userId(request: Parameters<RequestHandler>[0]): string {
  if (!request.authUser) throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");
  return request.authUser.id;
}

export function createCollectionsController(service: CollectionsService) {
  return {
    list: (async (request, response) => {
      response.json({ success: true, data: await service.list(userId(request)) });
    }) satisfies RequestHandler,

    get: (async (request, response) => {
      const id = parseId(request.params.id, "collectionId");
      response.json({ success: true, data: await service.get(userId(request), id) });
    }) satisfies RequestHandler,

    create: (async (request, response) => {
      const input = parsePayload(createCollectionSchema, request.body);
      response.status(201).json({ success: true, data: await service.create(userId(request), input) });
    }) satisfies RequestHandler,

    update: (async (request, response) => {
      const id = parseId(request.params.id, "collectionId");
      const input = parsePayload(updateCollectionSchema, request.body);
      response.json({ success: true, data: await service.update(userId(request), id, input) });
    }) satisfies RequestHandler,

    delete: (async (request, response) => {
      const id = parseId(request.params.id, "collectionId");
      await service.delete(userId(request), id);
      response.json({ success: true, data: { deleted: true } });
    }) satisfies RequestHandler,

    createRequest: (async (request, response) => {
      const collectionId = parseId(request.params.id, "collectionId");
      const input = parsePayload(createSavedRequestSchema, request.body);
      response.status(201).json({
        success: true,
        data: await service.createRequest(userId(request), collectionId, input),
      });
    }) satisfies RequestHandler,

    updateRequest: (async (request, response) => {
      const collectionId = parseId(request.params.id, "collectionId");
      const requestId = parseId(request.params.requestId, "requestId");
      const input = parsePayload(updateSavedRequestSchema, request.body);
      response.json({
        success: true,
        data: await service.updateRequest(userId(request), collectionId, requestId, input),
      });
    }) satisfies RequestHandler,

    deleteRequest: (async (request, response) => {
      const collectionId = parseId(request.params.id, "collectionId");
      const requestId = parseId(request.params.requestId, "requestId");
      await service.deleteRequest(userId(request), collectionId, requestId);
      response.json({ success: true, data: { deleted: true } });
    }) satisfies RequestHandler,
  };
}

export const collectionsController = createCollectionsController(collectionsService);
