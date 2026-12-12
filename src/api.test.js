import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Load a fresh copy of api.js (with its interceptors) for every test, and swap
// the network layer for a fake one so no real requests are sent.
const loadApi = async () => {
  vi.resetModules();
  vi.stubEnv("VITE_API_URL", "https://api.example.test/api");
  const module = await import("./api");
  const api = module.default;
  const requests = [];
  let nextStatus = 200;
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const response = { data: {}, status: nextStatus, statusText: "", headers: {}, config };
    if (nextStatus >= 400) {
      const error = new Error(`HTTP ${nextStatus}`);
      error.response = response;
      error.config = config;
      throw error;
    }
    return response;
  };
  const onUnauthorized = vi.fn(() => localStorage.removeItem("token"));
  module.setUnauthorizedHandler(onUnauthorized);
  return {
    api,
    requests,
    onUnauthorized,
    respondWith: (status) => { nextStatus = status; },
  };
};

describe("api client", () => {
  let client;
  beforeEach(async () => {
    client = await loadApi();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("builds URLs from VITE_API_URL", async () => {
    await client.api.get("/buses/");
    expect(client.api.getUri(client.requests[0])).toBe("https://api.example.test/api/buses/");
  });

  it("sends no Authorization header when logged out", async () => {
    await client.api.get("/buses/");
    expect(client.requests[0].headers.Authorization).toBeUndefined();
  });

  it("adds the saved token to every request", async () => {
    localStorage.setItem("token", "abc123");
    await client.api.get("/buses/");
    expect(client.requests[0].headers.Authorization).toBe("Token abc123");
  });

  it("signs out on a 401 while logged in, and still rejects for the caller", async () => {
    localStorage.setItem("token", "abc123");
    client.respondWith(401);
    const error = await client.api.get("/user/1/bookings/").catch((e) => e);
    expect(client.onUnauthorized).toHaveBeenCalledTimes(1);
    expect(error.response.status).toBe(401);
  });

  it("does not sign out on a 401 from a failed login (no token yet)", async () => {
    client.respondWith(401);
    await client.api.post("/login/", {}).catch(() => {});
    expect(client.onUnauthorized).not.toHaveBeenCalled();
  });

  it("does not sign out on other errors", async () => {
    localStorage.setItem("token", "abc123");
    client.respondWith(500);
    await client.api.get("/buses/").catch(() => {});
    expect(client.onUnauthorized).not.toHaveBeenCalled();
  });

  it("signs out only once when several requests fail together", async () => {
    localStorage.setItem("token", "abc123");
    client.respondWith(401);
    await Promise.all(["/a/", "/b/", "/c/"].map((url) => client.api.get(url).catch(() => {})));
    expect(client.onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
