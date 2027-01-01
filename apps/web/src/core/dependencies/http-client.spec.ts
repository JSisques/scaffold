import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/core/testing/fake-api";
import { session } from "@/core/session/session";
import { httpClient } from "./http-client";

describe("httpClient", () => {
  it("sends the access token, and renews it after a 401", async () => {
    const api = fakeApi({ items: [] });
    vi.stubGlobal("fetch", api.fetch);
    await session.refresh();

    await expect(httpClient.get("/v1/items")).resolves.toEqual({ items: [] });

    expect(api.requests).toEqual([
      ["/api/v1/auth/refresh", null],
      ["/api/v1/items", "Bearer token-1"],
      ["/api/v1/auth/refresh", null],
      ["/api/v1/items", "Bearer token-2"],
    ]);
  });
});
