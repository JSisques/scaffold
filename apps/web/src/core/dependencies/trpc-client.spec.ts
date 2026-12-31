import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/core/testing/fake-api";
import { session } from "@/core/session/session";
import { trpcClient } from "./trpc-client";

// Its own type, so that it does not need a router of the API.
const client = trpcClient as unknown as {
  notes: { findByCriteria: { query: (input: object) => Promise<unknown> } };
};

describe("trpcClient", () => {
  it("sends the access token, and renews it after a 401", async () => {
    const api = fakeApi([{ result: { data: { items: [] } } }]);
    vi.stubGlobal("fetch", api.fetch);
    await session.refresh();

    await expect(client.notes.findByCriteria.query({})).resolves.toEqual({
      items: [],
    });

    expect(
      api.requests.map(([url, token]) => [url.split("?")[0], token]),
    ).toEqual([
      ["/api/v1/auth/refresh", null],
      ["/api/trpc/notes.findByCriteria", "Bearer token-1"],
      ["/api/v1/auth/refresh", null],
      ["/api/trpc/notes.findByCriteria", "Bearer token-2"],
    ]);
  });
});
