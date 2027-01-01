import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { createServer as createHttpServer } from "node:http";
import { resolve } from "node:path";
import axios from "axios";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  envFile: false,
  resolve: { alias: { "@": resolve("src") } },
  server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  optimizeDeps: { noDiscovery: true, include: [] },
  define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("https://api.example.test") },
});
after(() => server.close());

globalThis.window = { location: new URL("https://admin.example.test/") };
const storage = new Map([["token", "old"], ["refresh_token", "old"], ["user_info", "old"]]);
globalThis.localStorage = {
  removeItem: key => storage.delete(key),
  setItem: (key, value) => storage.set(key, value),
};
let handle, calls;
const adapter = axios.defaults.adapter;
axios.defaults.adapter = async config => {
  calls.push(config);
  return handle(config);
};
after(() => { axios.defaults.adapter = adapter; });
const { useAuthStore } = await server.ssrLoadModule("/src/hooks/use-auth.ts");
const { login, logout, restoreSession, refreshSession } = await server.ssrLoadModule("/src/api/session.ts");
const { default: client } = await server.ssrLoadModule("/src/api/client.ts");
const state = () => useAuthStore.getState();
const result = (token, id = 7) => ({ token, user_info: { id } });
const success = (config, Result) => ({ config, status: 200, data: { StatusCode: 0, Result } });
function fail(config, status) {
  throw new axios.AxiosError("failed", "ERR_BAD_REQUEST", config, null, { status, data: { StatusMessage: "failed" } });
}

beforeEach(() => {
  state().clearAuth();
  calls = [];
  handle = config => success(config, result("new"));
});

test("credentials are only enabled for browser auth endpoints", async () => {
  await login({ phone: "test", password: "test" });
  await client.get("/user/profile");
  await assert.rejects(client.get("https://other.test/api"));
  await assert.rejects(client.get("//other.test/api"));
  await logout();
  assert.equal(calls.length, 3);
  const [signIn, profile, signOut] = calls;
  assert.ok(signIn.withCredentials && signOut.withCredentials && !profile.withCredentials);
  assert.equal(signIn.headers.Authorization, undefined);
  assert.equal(signIn.headers["X-Requested-With"], "XMLHttpRequest");
  assert.equal(profile.headers.Authorization, "Bearer new");
  assert.equal(signOut.headers.Authorization, "Bearer new");
  assert.equal(state().token, null);
  assert.equal(storage.size, 0);
});

test("parallel 401 responses share a cookie renewal and retry only once", async () => {
  state().setAuth(result("old"));
  handle = async config => {
    if (config.url.endsWith("/browser/refresh")) {
      assert.equal(config.headers.Authorization, undefined);
      assert.equal(config.data, "{}");
      await new Promise(resolve => setImmediate(resolve));
      return success(config, result("new"));
    }
    if (config.headers.Authorization === "Bearer old") fail(config, 401);
    assert.equal(config.headers.Authorization, "Bearer new");
    return success(config, {});
  };
  await Promise.all([client.get("/a"), client.get("/b"), client.get("/c")]);
  assert.equal(calls.length, 7);
  assert.equal(state().token, "new");
  assert.equal(storage.size, 0);
});

test("temporary failures preserve the session and errors omit Axios credentials", async () => {
  state().setAuth(result("old"));
  handle = config => fail(config, 503);
  await assert.rejects(restoreSession(), err => err.status === 503 && !err.config);
  assert.equal(state().token, "old");
  handle = config => fail(config, 401);
  await restoreSession();
  assert.equal(state().token, null);
  await assert.rejects(login({ phone: "test", password: "test" }), err => !err.config && !err.request);
});

test("a delayed renewal cannot restore a session after logout", async () => {
  state().setAuth(result("old"));
  const started = Promise.withResolvers();
  const finish = Promise.withResolvers();
  handle = async config => {
    started.resolve();
    await finish.promise;
    return success(config, result("new"));
  };
  const pending = refreshSession();
  await started.promise;
  state().clearAuth();
  finish.resolve();
  await assert.rejects(pending);
  assert.equal(state().token, null);
});

test("a cookie belonging to another account cannot replay a write", async () => {
  state().setAuth(result("old"));
  handle = config => config.url.endsWith("/browser/refresh") ? success(config, result("new", 9)) : fail(config, 401);
  await assert.rejects(client.post("/write", {}));
  assert.equal(calls.length, 2);
  assert.equal(state().token, null);
});

test("dashboard requests share one renewal before sending a near-expiry token", async () => {
  const now = Math.floor(Date.now() / 1000);
  state().setAuth({ ...result("old"), access_token_expires_at: now + 10 });
  handle = config => {
    if (config.url.endsWith("/browser/refresh")) {
      return success(config, { ...result("new"), access_token_expires_at: now + 7200 });
    }
    assert.equal(config.headers.Authorization, "Bearer new");
    return success(config, {});
  };
  await Promise.all(Array.from({ length: 14 }, (_, i) => client.get("/stats/" + i)));
  assert.equal(calls.length, 15);
  assert.ok(calls[0].url.endsWith("/browser/refresh"));
  await client.get("/next");
  assert.equal(calls.length, 16);
});

test("a proactive renewal cannot send a queued write under another account", async () => {
  state().setAuth({ ...result("old"), access_token_expires_at: 1 });
  handle = config => success(config, result("new", 9));
  await assert.rejects(client.post("/write", {}));
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith("/browser/refresh"));
  assert.equal(state().token, null);
});
