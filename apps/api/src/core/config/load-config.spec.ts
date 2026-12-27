import { describe, expect, it } from "vitest";
import { loadConfig } from "./load-config";

const URL_VALUE = "postgres://user:secret@localhost:5432/db";

describe("loadConfig", () => {
  it("reads the port, the database url and the trusted proxies", () => {
    expect(
      loadConfig({
        PORT: "4000",
        DATABASE_URL: URL_VALUE,
        TRUST_PROXY: "10.0.0.5",
      }),
    ).toEqual({
      port: 4000,
      databaseUrl: URL_VALUE,
      trustedProxies: ["10.0.0.5"],
    });
  });

  it("defaults the port, trusts no proxy and accepts the postgresql scheme", () => {
    const url = "postgresql://localhost/db";
    expect(loadConfig({ DATABASE_URL: url })).toEqual({
      port: 3000,
      databaseUrl: url,
      trustedProxies: [],
    });
  });

  it("rejects an invalid port", () => {
    expect(() => loadConfig({ PORT: "abc", DATABASE_URL: URL_VALUE })).toThrow(
      'Invalid PORT: "abc"',
    );
  });

  it.each([undefined, "", "   "])(
    "names the missing variable when DATABASE_URL is %j",
    (value) => {
      expect(() => loadConfig({ DATABASE_URL: value })).toThrow(
        "Missing DATABASE_URL",
      );
    },
  );

  it.each(["not a url", "mysql://user:secret@localhost/db"])(
    "rejects %j without echoing it",
    (value) => {
      expect(() => loadConfig({ DATABASE_URL: value })).toThrow(
        /^Invalid DATABASE_URL: expected a postgres:\/\/ or postgresql:\/\/ URL$/,
      );
    },
  );
});
