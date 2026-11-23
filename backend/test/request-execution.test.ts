import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import express, { type RequestHandler } from "express";
import { after, before, describe, it } from "node:test";
import { errorHandler } from "../src/middleware/error-handler.js";
import { createRequestExecutionRouter } from "../src/modules/request-execution/request-execution.routes.js";
import { executeRequestSchema } from "../src/modules/request-execution/request-execution.schemas.js";
import { isPublicAddress, resolveAndPinPublicAddress } from "../src/modules/request-execution/request-execution.security.js";
import { createRequestExecutor, MAX_RESPONSE_BYTES } from "../src/modules/request-execution/request-execution.service.js";
import { HTTP_METHODS, type ExecuteRequestResult } from "../src/modules/request-execution/request-execution.types.js";

const user = { id: "test-user", username: "tester", email: "test@example.com", createdAt: new Date() };
const authenticated: RequestHandler = (req, _res, next) => { req.authUser = user; next(); };
const okResult: ExecuteRequestResult = {
  status: 200, durationMs: 4, sizeBytes: 2, headers: { "content-type": "application/json" }, body: { ok: true },
};
let server: Server;
let origin: string;
let receivedRequestHeaders: Record<string, string> = {};

async function listen(app: express.Express): Promise<string> {
  server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind to a TCP port.");
  return `http://127.0.0.1:${address.port}`;
}

async function post(body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${origin}/api/requests/execute`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-orbit-request": "1", ...headers },
    body: JSON.stringify(body),
  });
}

before(async () => {
  const app = express();
  app.use("/api/requests", createRequestExecutionRouter({
    authenticate: authenticated,
    execute: async (_userId, input) => { receivedRequestHeaders = input.headers; return okResult; },
  }));
  app.use(errorHandler);
  origin = await listen(app);
});
after(async () => { if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); });

describe("request execution endpoint", () => {
  it("accepts a valid authenticated request and returns inspection data", async () => {
    const response = await post({ url: "https://example.com/health", method: "GET", headers: {} }, { cookie: "api_session=orbit-session-secret" });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, okResult);
    assert.deepEqual(receivedRequestHeaders, {});
  });

  it("rejects invalid methods and transport-controlled headers", async () => {
    const invalidMethod = await post({ url: "https://example.com", method: "TRACE", headers: {} });
    assert.equal(invalidMethod.status, 400);
    const blockedHeader = await post({ url: "https://example.com", method: "GET", headers: { Host: "internal" } });
    assert.equal(blockedHeader.status, 400);
  });

  it("rejects cross-origin requests that could be CSRF attempts", async () => {
    const response = await post({ url: "https://example.com", method: "GET", headers: {} }, { origin: "https://attacker.example" });
    assert.equal(response.status, 403);
  });

  it("rate limits authenticated users", async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    const app = express();
    app.use("/api/requests", createRequestExecutionRouter({ authenticate: authenticated, execute: async () => okResult, limit: 1 }));
    app.use(errorHandler);
    origin = await listen(app);
    const payload = { url: "https://example.com", method: "GET", headers: {} };
    assert.equal((await post(payload)).status, 200);
    assert.equal((await post(payload)).status, 429);
  });

  it("rejects requests without a session", async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    const app = express();
    app.use("/api/requests", createRequestExecutionRouter({ execute: async () => okResult }));
    app.use(errorHandler);
    const unauthenticatedOrigin = await listen(app);
    const response = await fetch(`${unauthenticatedOrigin}/api/requests/execute`, {
      method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-orbit-request": "1" },
      body: JSON.stringify({ url: "https://example.com", method: "GET", headers: {} }),
    });
    assert.equal(response.status, 401);
  });
});

describe("request validation and outbound safety", () => {
  it("blocks private, loopback, link-local, mapped, and reserved addresses", () => {
    for (const address of [
      "0.0.0.0", "127.0.0.1", "10.2.3.4", "100.64.0.1", "172.16.0.1", "192.168.1.1",
      "169.254.169.254", "198.18.0.1", "224.0.0.1", "240.0.0.1", "::1", "fc00::1", "fe80::1",
      "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2001:2::1", "2001:db8::1", "2002:7f00:1::", "3fff::1", "5f00::1",
    ]) {
      assert.equal(isPublicAddress(address), false, `${address} should be restricted`);
    }
    assert.equal(isPublicAddress("8.8.8.8"), true, "public IPv4 should be allowed");
    assert.equal(isPublicAddress("2606:4700:4700::1111"), true, "global IPv6 should be allowed");
  });

  it("rejects literal and DNS-resolved SSRF targets, including mixed public/private DNS answers", async () => {
    await assert.rejects(resolveAndPinPublicAddress("127.0.0.1"), { code: "TARGET_ADDRESS_BLOCKED" });
    await assert.rejects(resolveAndPinPublicAddress("rebind.example", async () => [
      { address: "93.184.216.34", family: 4 }, { address: "10.0.0.2", family: 4 },
    ]), { code: "TARGET_ADDRESS_BLOCKED" });
  });

  it("pins the validated DNS answer and does not forward ambient session headers", async () => {
    let pinned = "";
    let outboundHeaders: Record<string, string> = {};
    const execute = createRequestExecutor({
      resolver: async () => ({ address: "93.184.216.34", family: 4 }),
      transport: async (_url, address, input) => {
        pinned = address.address;
        outboundHeaders = input.headers;
        return { status: 200, headers: { "content-type": "application/json", "set-cookie": ["secret=1"] }, body: Buffer.from('{"ok":true}') };
      },
    });
    const result = await execute(user.id, { url: "https://example.com", method: "GET", headers: { Authorization: "Bearer target-token" } });
    assert.equal(pinned, "93.184.216.34");
    assert.deepEqual(outboundHeaders, { Authorization: "Bearer target-token" });
    assert.deepEqual(result.body, { ok: true });
    assert.deepEqual(result.headers, { "content-type": "application/json" });
  });

  it("uses the pinned address for a real socket and enforces transport limits", async () => {
    let targetHits = 0;
    let capturedAuthorization: string | undefined;
    const targetServer = createServer((req, res) => {
      targetHits += 1;
      capturedAuthorization = req.headers.authorization;
      if (req.url === "/redirect") {
        res.writeHead(302, { location: "http://127.0.0.1/private" }).end();
      } else if (req.url === "/hang") {
        // Deliberately leave the response open to exercise the real socket timeout.
      } else if (req.url === "/large") {
        res.writeHead(200, { "content-type": "application/octet-stream" }).end(Buffer.alloc(MAX_RESPONSE_BYTES + 1));
      } else {
        res.writeHead(201, { "content-type": "application/json", "set-cookie": "target=secret" });
        res.end(JSON.stringify({ received: req.method }));
      }
    });
    targetServer.listen(0, "127.0.0.1");
    await once(targetServer, "listening");
    const address = targetServer.address();
    if (!address || typeof address === "string") throw new Error("Target test server did not bind to a TCP port.");
    const resolveToTestServer = async () => ({ address: "127.0.0.1", family: 4 as const });
    const execute = createRequestExecutor({ resolver: resolveToTestServer, timeoutMs: 30 });
    const baseUrl = `http://api.example.test:${address.port}`;

    try {
      const success = await execute(user.id, {
        url: `${baseUrl}/success`, method: "POST", headers: { Authorization: "Bearer target-credential" }, body: "payload",
      });
      assert.equal(success.status, 201);
      assert.deepEqual(success.body, { received: "POST" });
      assert.equal(capturedAuthorization, "Bearer target-credential");
      assert.equal("set-cookie" in success.headers, false);

      const redirect = await execute(user.id, { url: `${baseUrl}/redirect`, method: "GET", headers: {} });
      assert.equal(redirect.status, 302);
      assert.equal(targetHits, 2, "the private redirect target must not be contacted");
      assert.equal("location" in redirect.headers, false);

      await assert.rejects(execute(user.id, { url: `${baseUrl}/hang`, method: "GET", headers: {} }), { code: "UPSTREAM_TIMEOUT" });
      await assert.rejects(execute(user.id, { url: `${baseUrl}/large`, method: "GET", headers: {} }), { code: "UPSTREAM_RESPONSE_TOO_LARGE" });
    } finally {
      await new Promise<void>((resolve, reject) => targetServer.close((error) => error ? reject(error) : resolve()));
    }
  });

  it("enforces the per-user concurrent execution limit", async () => {
    let started = 0;
    let signalStarted!: () => void;
    const bothStarted = new Promise<void>((resolve) => { signalStarted = resolve; });
    const releases: Array<(value: { status: number; headers: Record<string, string>; body: Buffer }) => void> = [];
    const execute = createRequestExecutor({
      resolver: async () => ({ address: "93.184.216.34", family: 4 }),
      transport: async () => new Promise((resolve) => {
        started += 1;
        releases.push(resolve);
        if (started === 2) signalStarted();
      }),
    });
    const request = { url: "https://example.com", method: "GET" as const, headers: {} };
    const running = [execute(user.id, request), execute(user.id, request)];
    await bothStarted;
    await assert.rejects(execute(user.id, request), { code: "REQUEST_CONCURRENCY_LIMIT" });
    for (const release of releases) release({ status: 200, headers: {}, body: Buffer.alloc(0) });
    await Promise.all(running);
  });

  it("validates method/body combinations before execution", () => {
    for (const method of HTTP_METHODS) {
      assert.equal(executeRequestSchema.safeParse({ url: "https://example.com", method, headers: {} }).success, true);
    }
    for (const method of ["GET", "DELETE"] as const) {
      assert.equal(executeRequestSchema.safeParse({ url: "https://example.com", method, headers: {}, body: "x" }).success, false);
    }
    for (const method of ["POST", "PUT", "PATCH"] as const) {
      assert.equal(executeRequestSchema.safeParse({ url: "https://example.com", method, headers: {}, body: "x" }).success, true);
    }
    assert.equal(executeRequestSchema.safeParse({ url: "file:///etc/passwd", method: "GET", headers: {} }).success, false);
  });

  it("maps upstream timeouts and oversized bodies to bounded errors", async () => {
    const timeoutExecutor = createRequestExecutor({
      resolver: async () => ({ address: "93.184.216.34", family: 4 }), timeoutMs: 10,
      transport: async (_url, _address, _input, signal) => new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      }),
    });
    await assert.rejects(timeoutExecutor(user.id, { url: "https://example.com", method: "GET", headers: {} }), { code: "UPSTREAM_TIMEOUT" });

    const largeExecutor = createRequestExecutor({
      resolver: async () => ({ address: "93.184.216.34", family: 4 }),
      transport: async () => ({ status: 200, headers: {}, body: Buffer.alloc(MAX_RESPONSE_BYTES + 1) }),
    });
    await assert.rejects(largeExecutor(user.id, { url: "https://example.com", method: "GET", headers: {} }), { code: "UPSTREAM_RESPONSE_TOO_LARGE" });
  });

  it("returns redirect responses without following their location", async () => {
    let calls = 0;
    const execute = createRequestExecutor({
      resolver: async () => ({ address: "93.184.216.34", family: 4 }),
      transport: async () => { calls += 1; return { status: 302, headers: { location: "http://127.0.0.1/admin" }, body: Buffer.alloc(0) }; },
    });
    const result = await execute(user.id, { url: "https://example.com", method: "GET", headers: {} });
    assert.equal(result.status, 302);
    assert.equal(calls, 1);
    assert.equal("location" in result.headers, false);
  });
});
