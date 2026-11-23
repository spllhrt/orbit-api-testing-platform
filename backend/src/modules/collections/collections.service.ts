import type { PrismaClient } from "../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/api-error.js";
import { executeRequestSchema } from "../request-execution/request-execution.schemas.js";
import type {
  CreateCollectionPayload,
  CreateSavedRequestPayload,
  UpdateCollectionPayload,
  UpdateSavedRequestPayload,
} from "./collections.schemas.js";

const collectionNotFound = () => new ApiError(404, "COLLECTION_NOT_FOUND", "The collection was not found.");
const savedRequestNotFound = () => new ApiError(404, "SAVED_REQUEST_NOT_FOUND", "The saved request was not found.");

export function createCollectionsService(database: PrismaClient = prisma) {
  async function findOwnedCollection(userId: string, collectionId: string) {
    const collection = await database.collection.findFirst({
      where: { id: collectionId, userId },
      select: { id: true },
    });
    if (!collection) throw collectionNotFound();
    return collection;
  }

  return {
    list(userId: string) {
      return database.collection.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        include: { _count: { select: { requests: true } } },
      });
    },

    async get(userId: string, collectionId: string) {
      const collection = await database.collection.findFirst({
        where: { id: collectionId, userId },
        include: { requests: { orderBy: { updatedAt: "desc" } } },
      });
      if (!collection) throw collectionNotFound();
      return collection;
    },

    async create(userId: string, input: CreateCollectionPayload) {
      return database.collection.create({ data: { ...input, userId } });
    },

    async update(userId: string, collectionId: string, input: UpdateCollectionPayload) {
      const result = await database.collection.updateMany({
        where: { id: collectionId, userId },
        data: input,
      });
      if (result.count === 0) throw collectionNotFound();
      return database.collection.findFirst({ where: { id: collectionId, userId } });
    },

    async delete(userId: string, collectionId: string) {
      const result = await database.collection.deleteMany({ where: { id: collectionId, userId } });
      if (result.count === 0) throw collectionNotFound();
    },

    async createRequest(userId: string, collectionId: string, input: CreateSavedRequestPayload) {
      await findOwnedCollection(userId, collectionId);
      const { name, method, url, headers, body } = input;
      return database.savedRequest.create({
        data: { name, method, url, headers, ...(body === undefined ? {} : { body }), collectionId },
      });
    },

    async updateRequest(
      userId: string,
      collectionId: string,
      requestId: string,
      input: UpdateSavedRequestPayload,
    ) {
      await findOwnedCollection(userId, collectionId);
      const current = await database.savedRequest.findFirst({ where: { id: requestId, collectionId } });
      if (!current) throw savedRequestNotFound();

      const merged = {
        method: input.method ?? current.method,
        url: input.url ?? current.url,
        headers: input.headers ?? current.headers,
        ...("body" in input ? (input.body === null ? {} : { body: input.body }) : current.body === null ? {} : { body: current.body }),
      };
      const requestValidation = executeRequestSchema.safeParse(merged);
      if (!requestValidation.success) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          "The saved request configuration is invalid.",
          requestValidation.error.issues.map((issue) => ({
            field: issue.path.map(String).join("."),
            message: issue.message,
          })),
        );
      }

      const data = {
        ...input,
        ...(input.body === null ? { body: null } : {}),
      };
      const result = await database.savedRequest.updateMany({
        where: { id: requestId, collectionId },
        data,
      });
      if (result.count === 0) throw savedRequestNotFound();
      return database.savedRequest.findFirst({ where: { id: requestId, collectionId } });
    },

    async deleteRequest(userId: string, collectionId: string, requestId: string) {
      await findOwnedCollection(userId, collectionId);
      const result = await database.savedRequest.deleteMany({ where: { id: requestId, collectionId } });
      if (result.count === 0) throw savedRequestNotFound();
    },
  };
}

export type CollectionsService = ReturnType<typeof createCollectionsService>;
export const collectionsService = createCollectionsService();
