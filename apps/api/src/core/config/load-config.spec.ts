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
        // setup:if grpc
        GRPC_PORT: "6000",
        GRPC_REFLECTION: "true",
        // setup:end
      }),
    ).toEqual({
      // setup:if grpc
      grpcPort: 6000,
      grpcReflection: true,
      // setup:end
      port: 4000,
      databaseUrl: URL_VALUE,
      trustedProxies: ["10.0.0.5"],
    });
  });

  it("defaults the port, trusts no proxy and accepts the postgresql scheme", () => {
    const url = "postgresql://localhost/db";
    expect(loadConfig({ DATABASE_URL: url })).toEqual({
      // setup:if grpc
      grpcPort: 50051,
      grpcReflection: false,
      // setup:end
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

  // setup:if grpc
  it.each([
    [{ GRPC_PORT: "abc" }, 'Invalid GRPC_PORT: "abc"'],
    [{ GRPC_REFLECTION: "yes" }, 'Invalid GRPC_REFLECTION: "yes"'],
    [{ GRPC_PORT: "3000" }, "GRPC_PORT and PORT must differ: both are 3000"],
    [{ PORT: "50051" }, "GRPC_PORT and PORT must differ: both are 50051"],
  ])("rejects %j", (env, message) => {
    expect(() => loadConfig({ ...env, DATABASE_URL: URL_VALUE })).toThrow(
      message,
    );
  });
  // setup:end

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
