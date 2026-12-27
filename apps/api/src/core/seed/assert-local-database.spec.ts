import { describe, expect, it } from "vitest";
import { assertLocalDatabase } from "./assert-local-database";

const url = (host: string) => `postgres://user:secret@${host}:5432/scaffold`;

describe("assertLocalDatabase", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])("accepts %s", (host) => {
    expect(() => assertLocalDatabase(url(host), undefined)).not.toThrow();
  });

  it("refuses to run in production, even on a local database", () => {
    expect(() => assertLocalDatabase(url("localhost"), "production")).toThrow(
      "NODE_ENV is production",
    );
  });

  it("refuses the database of another machine without showing its URL", () => {
    expect(() => assertLocalDatabase(url("db.example"), undefined)).toThrow(
      /^The example data is only for a local database: DATABASE_URL points to another machine$/,
    );
  });
});
