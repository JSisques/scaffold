import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseArguments, parseField } from "./arguments.ts";

describe("parseField", () => {
  it("reads the name, the type and the options in any order", () => {
    assert.deepEqual(parseField("title:string:min=1:max=120"), {
      name: "title",
      type: "string",
      optional: false,
      min: 1,
      max: 120,
    });
    assert.deepEqual(parseField("amount:number:max=2.5:optional:min=-1"), {
      name: "amount",
      type: "number",
      optional: true,
      min: -1,
      max: 2.5,
    });
  });

  for (const [text, reason] of [
    ["title", /name:type/],
    [":string", /name:type/],
    ["title:text", /the type is one of/],
    ["title:string:max=many", /max is not a number/],
    ["title:string:min=1:min=2", /min is given twice/],
    ["title:string?", /the type is one of/],
    ["title:string:required", /unknown option "required"/],
  ] as const) {
    it(`rejects ${text}`, () => {
      assert.throws(() => parseField(text), reason);
    });
  }
});

describe("parseArguments", () => {
  it("gives every argument, with --field repeated", () => {
    assert.deepEqual(
      parseArguments([
        "--context",
        "billing",
        "--entity",
        "invoice",
        "--plural",
        "invoices",
        "--field",
        "title:string",
        "--field",
        "paid:boolean",
        "--operations",
        "create, search",
        "--transports",
        "rest,mcp",
        "--web",
        "rest",
      ]),
      {
        context: "billing",
        entity: "invoice",
        plural: "invoices",
        fields: [
          { name: "title", type: "string", optional: false },
          { name: "paid", type: "boolean", optional: false },
        ],
        operations: ["create", "search"],
        transports: ["rest", "mcp"],
        web: "rest",
        help: false,
      },
    );
  });

  it("leaves out what was not given, so it is asked", () => {
    assert.deepEqual(parseArguments([]), { help: false });
    assert.deepEqual(parseArguments(["--transports", "", "--help"]), {
      transports: [],
      help: true,
    });
  });

  for (const argv of [["--nope"], ["billing"], ["--context"]]) {
    it(`rejects ${argv.join(" ")}`, () => {
      assert.throws(() => parseArguments(argv), { name: "Error" });
    });
  }

  for (const [name, first, second] of [
    ["context", "billing", "sales"],
    ["entity", "invoice", "order"],
    ["plural", "invoices", "orders"],
    ["operations", "create", "search"],
    ["transports", "rest", "graphql"],
    ["web", "rest", "trpc"],
  ] as const) {
    it(`rejects a second --${name}, instead of forgetting the first`, () => {
      assert.throws(
        () => parseArguments([`--${name}`, first, `--${name}=${second}`]),
        { message: `Give --${name} only once` },
      );
    });
  }
});
