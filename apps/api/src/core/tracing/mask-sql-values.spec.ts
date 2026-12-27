import { describe, expect, it } from "vitest";
import { maskSqlValues } from "./mask-sql-values";

describe("maskSqlValues", () => {
  it.each([
    [
      `insert into "note" ("id", "title") values ('01a2', 'My title')`,
      `insert into "note" ("id", "title") values (?, ?)`,
    ],
    [`"title" = 'it''s "mine"' and "a" = 'b'`, `"title" = ? and "a" = ?`],
    [`"title" = E'a\\\\''s3cret' limit 20`, `"title" = ? limit ?`],
    [
      `"n0"."price" > 12.5 and "o'x" = 's3cret'`,
      `"n0"."price" > ? and "o'x" = ?`,
    ],
    ["select n0.id from note n0", "select n0.id from note n0"],
  ])("masks %s", (text, masked) => {
    expect(maskSqlValues(text)).toBe(masked);
  });
});
