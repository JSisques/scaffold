import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/core/testing/fake-api";
import { session } from "@/core/session/session";
import { graphqlClient } from "./graphql-client";

describe("graphqlClient", () => {
  it("sends the access token, and renews it after a 401", async () => {
    const api = fakeApi({ data: { alive: true } });
    vi.stubGlobal("fetch", api.fetch);
    await session.refresh();

    await expect(graphqlClient.graphql("{ alive }")).resolves.toEqual({
      alive: true,
    });

    expect(api.requests).toEqual([
      ["/api/v1/auth/refresh", null],
      ["/api/graphql", "Bearer token-1"],
      ["/api/v1/auth/refresh", null],
      ["/api/graphql", "Bearer token-2"],
    ]);
  });
});
