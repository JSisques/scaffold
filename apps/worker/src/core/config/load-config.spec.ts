import { describe, expect, it } from "vitest";
import { loadConfig } from "./load-config";

const env = {
  DATABASE_URL: "postgres://user:secret@localhost:5432/db",
  REDIS_URL: "redis://:secret@localhost:6379/0",
};

describe("loadConfig", () => {
  it("reads the port and the urls", () => {
    expect(loadConfig({ ...env, WORKER_PORT: "4000" })).toEqual({
      port: 4000,
      databaseUrl: env.DATABASE_URL,
      redisUrl: env.REDIS_URL,
    });
  });

  // `PORT` belongs to the api, and both apps get it in `pnpm dev`.
  it("ignores PORT and accepts the other schemes", () => {
    const urls = {
      DATABASE_URL: "postgresql://localhost/db",
      REDIS_URL: "rediss://localhost",
    };

    expect(loadConfig({ ...urls, PORT: "4000" })).toEqual({
      port: 3001,
      databaseUrl: urls.DATABASE_URL,
      redisUrl: urls.REDIS_URL,
    });
  });

  it("rejects an invalid port", () => {
    expect(() => loadConfig({ ...env, WORKER_PORT: "abc" })).toThrow(
      'Invalid WORKER_PORT: "abc"',
    );
  });

  describe.each(["DATABASE_URL", "REDIS_URL"])("%s", (name) => {
    it.each([undefined, "", "   "])("names it when it is %j", (value) => {
      expect(() => loadConfig({ ...env, [name]: value })).toThrow(
        `Missing ${name}`,
      );
    });

    it.each(["not a url", "mysql://user:secret@localhost/db"])(
      "rejects %j without echoing it",
      (value) => {
        let message = "";
        try {
          loadConfig({ ...env, [name]: value });
        } catch (error) {
          message = (error as Error).message;
        }

        expect(message).toMatch(new RegExp(`^Invalid ${name}: expected `));
        expect(message).not.toContain("secret");
        expect(message).not.toContain(value);
      },
    );
  });
});
