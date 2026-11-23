import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import express, { type RequestHandler } from "express";
import { after, before, describe, it } from "node:test";
import type { PrismaClient } from "../src/generated/prisma/client.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import { createCollectionsRouter } from "../src/modules/collections/collections.routes.js";
import { createCollectionsService } from "../src/modules/collections/collections.service.js";
import { ApiError } from "../src/utils/api-error.js";

const ownerId = "25c2f13e-9b74-4b62-9b8a-d3711d06f101";
const otherUserId = "25c2f13e-9b74-4b62-9b8a-d3711d06f102";
type Row = Record<string, any>;

function createMemoryDatabase() {
  const collections: Row[] = [];
  const requests: Row[] = [];
  const matches = (row: Row, where: Row) => Object.entries(where).every(([key, value]) => row[key] === value);

  const collection = {
    findMany: async ({ where }: Row) => collections.filter((row) => matches(row, where)).map((row) => ({
      ...row,
      _count: { requests: requests.filter((request) => request.collectionId === row.id).length },
    })),
    findFirst: async ({ where, include, select }: Row) => {
      const row = collections.find((item) => matches(item, where));
      if (!row) return null;
      if (select) return { id: row.id };
      if (include?.requests) {
        return { ...row, requests: requests.filter((request) => request.collectionId === row.id).map((item) => ({ ...item })) };
      }
      return { ...row };
    },
    create: async ({ data }: Row) => {
      const now = new Date();
      const row = { id: randomUUID(), ...data, createdAt: now, updatedAt: now };
      collections.push(row);
      return { ...row };
    },
    updateMany: async ({ where, data }: Row) => {
      const row = collections.find((item) => matches(item, where));
      if (!row) return { count: 0 };
      Object.assign(row, data, { updatedAt: new Date() });
      return { count: 1 };
    },
    deleteMany: async ({ where }: Row) => {
      const rowIndex = collections.findIndex((item) => matches(item, where));
      if (rowIndex < 0) return { count: 0 };
      const [removed] = collections.splice(rowIndex, 1);
      for (let index = requests.length - 1; index >= 0; index -= 1) {
        if (requests[index].collectionId === removed.id) requests.splice(index, 1);
      }
      return { count: 1 };
    },
  };

  const savedRequest = {
    create: async ({ data }: Row) => {
      const now = new Date();
      const row = { id: randomUUID(), ...data, createdAt: now, updatedAt: now };
      requests.push(row);
      return { ...row };
    },
    findFirst: async ({ where }: Row) => {
      const row = requests.find((item) => matches(item, where));
      return row ? { ...row } : null;
    },
    updateMany: async ({ where, data }: Row) => {
      const row = requests.find((item) => matches(item, where));
      if (!row) return { count: 0 };
      Object.assign(row, data, { updatedAt: new Date() });
      return { count: 1 };
    },
    deleteMany: async ({ where }: Row) => {
      const index = requests.findIndex((item) => matches(item, where));
      if (index < 0) return { count: 0 };
      requests.splice(index, 1);
      return { count: 1 };
    },
  };

  return { database: { collection, savedRequest } as unknown as PrismaClient, collections, requests };
}

let server: Server;
let origin: string;
let fixture: ReturnType<typeof createMemoryDatabase>;
const authenticate: RequestHandler = (request, _response, next) => {
  const id = request.get("x-test-user");
  if (!id) throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");
  request.authUser = { id, username: "tester", email: "tester@example.com", createdAt: new Date() };
  next();
};

async function listen() {
  const app = express();
  const service = createCollectionsService(fixture.database);
  app.use("/api/collections", createCollectionsRouter({ authenticate, service }));
  app.use(errorHandler);
  server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind to a TCP port.");
  origin = `http://127.0.0.1:${address.port}`;
}

async function call(path: string, method = "GET", body?: unknown, userId = ownerId) {
  return fetch(`${origin}/api/collections${path}`, {
    method,
    headers: {
      ...(userId ? { "x-test-user": userId } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

before(async () => {
  fixture = createMemoryDatabase();
  await listen();
});
after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

describe("collections and saved requests API", () => {
  it("creates and lists only the authenticated user's collections", async () => {
    const created = await call("/", "POST", { name: "Main", description: "Personal APIs", userId: otherUserId });
    assert.equal(created.status, 400, "clients cannot supply userId");
    const response = await call("/", "POST", { name: "Main", description: "Personal APIs" });
    assert.equal(response.status, 201);
    const data = (await response.json() as any).data;
    assert.equal(data.userId, ownerId);
    const listed = await call("/");
    assert.equal(listed.status, 200);
    assert.equal((await listed.json() as any).data.length, 1);
    assert.equal((await call("/", "GET", undefined, otherUserId)).status, 200);
    assert.equal((await (await call("/", "GET", undefined, otherUserId)).json() as any).data.length, 0);
  });

  it("updates and deletes collections, cascading saved requests", async () => {
    const collectionId = fixture.collections[0].id;
    const createRequest = await call(`/${collectionId}/requests`, "POST", {
      name: "Health", method: "GET", url: "https://example.com/health", headers: {},
    });
    assert.equal(createRequest.status, 201);
    assert.equal(fixture.requests.length, 1);
    const updated = await call(`/${collectionId}`, "PATCH", { name: "Renamed" });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json() as any).data.name, "Renamed");
    const detail = await call(`/${collectionId}`);
    assert.equal((await detail.json() as any).data.requests.length, 1);
    const deleted = await call(`/${collectionId}`, "DELETE");
    assert.equal(deleted.status, 200);
    assert.equal(fixture.requests.length, 0, "collection deletion cascades to saved requests");
    assert.equal((await call(`/${collectionId}`)).status, 404);
  });

  it("creates, updates, and deletes saved requests with validated configurations", async () => {
    const collection = await call("/", "POST", { name: "CRUD" });
    const collectionId = (await collection.json() as any).data.id;
    const created = await call(`/${collectionId}/requests`, "POST", {
      name: "Create user", method: "POST", url: "https://example.com/users", headers: { "content-type": "application/json" }, body: "{}",
    });
    assert.equal(created.status, 201);
    const requestId = (await created.json() as any).data.id;
    const changed = await call(`/${collectionId}/requests/${requestId}`, "PATCH", { name: "Update user", method: "PATCH" });
    assert.equal(changed.status, 200);
    assert.equal((await changed.json() as any).data.method, "PATCH");
    assert.equal((await call(`/${collectionId}/requests/${requestId}`, "DELETE")).status, 200);
    assert.equal(fixture.requests.some((request) => request.id === requestId), false);
  });

  it("rejects unauthenticated and cross-user access", async () => {
    assert.equal((await call("/", "GET", undefined, "")).status, 401);
    const collectionId = fixture.collections[0]?.id ?? (await (await call("/", "POST", { name: "Owned" })).json() as any).data.id;
    assert.equal((await call(`/${collectionId}`, "GET", undefined, otherUserId)).status, 404);
    assert.equal((await call(`/${collectionId}`, "PATCH", { name: "Stolen" }, otherUserId)).status, 404);
    assert.equal((await call(`/${collectionId}`, "DELETE", undefined, otherUserId)).status, 404);

    const request = await call(`/${collectionId}/requests`, "POST", {
      name: "Private", method: "GET", url: "https://example.com", headers: {},
    });
    const requestId = (await request.json() as any).data.id;
    assert.equal((await call(`/${collectionId}/requests/${requestId}`, "PATCH", { name: "Tampered" }, otherUserId)).status, 404);
    assert.equal((await call(`/${collectionId}/requests/${requestId}`, "DELETE", undefined, otherUserId)).status, 404);
  });

  it("rejects unsupported methods, unsafe URLs, invalid headers, and incompatible updates", async () => {
    const collection = await call("/", "POST", { name: "Validation" });
    const collectionId = (await collection.json() as any).data.id;
    const invalid = [
      { name: "Bad method", method: "TRACE", url: "https://example.com", headers: {} },
      { name: "Unsupported URL", method: "GET", url: "ftp://example.com", headers: {} },
      { name: "Bad header", method: "GET", url: "https://example.com", headers: { Host: "internal" } },
      { name: "GET body", method: "GET", url: "https://example.com", headers: {}, body: "not allowed" },
    ];
    for (const payload of invalid) {
      assert.equal((await call(`/${collectionId}/requests`, "POST", payload)).status, 400);
    }
    const created = await call(`/${collectionId}/requests`, "POST", {
      name: "Has body", method: "POST", url: "https://example.com", headers: {}, body: "data",
    });
    const requestId = (await created.json() as any).data.id;
    assert.equal((await call(`/${collectionId}/requests/${requestId}`, "PATCH", { method: "GET" })).status, 400);
  });
});
