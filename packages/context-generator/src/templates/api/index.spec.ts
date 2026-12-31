import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  OPERATIONS,
  TRANSPORTS,
  type IField,
  type IModel,
  type Operation,
  type Transport,
} from "../../model/model.ts";
import { toName } from "../../model/names.ts";
import { stripNonCode } from "../../output/imports.ts";
import { apiTemplates } from "./index.ts";

const fields: IField[] = [
  { name: "title", type: "string", optional: false, min: 2, max: 120 },
  { name: "notes", type: "string", optional: true },
  { name: "quantity", type: "integer", optional: false },
  { name: "amount", type: "number", optional: true, min: 0, max: 10 },
  { name: "paid", type: "boolean", optional: false },
  { name: "dueAt", type: "date", optional: true },
];

const subsets = <T>(items: readonly T[]): T[][] =>
  items.reduce<T[][]>(
    (all, item) => [...all, ...all.map((subset) => [...subset, item])],
    [[]],
  );

/** Fields without a text, a required one or a limit, which some specs read. */
const FIELD_SETS: IField[][] = [
  fields,
  [{ name: "done", type: "boolean", optional: true }],
  [{ name: "score", type: "number", optional: false }],
];

/** Every combination of operations and transports. */
const models: IModel[] = subsets(OPERATIONS)
  .filter((operations) => operations.length > 0)
  .flatMap((operations) =>
    subsets(TRANSPORTS).flatMap((transports) =>
      FIELD_SETS.map((set) => ({
        context: toName("billing"),
        entity: toName("invoice-line"),
        plural: toName("invoice-lines"),
        fields: set,
        operations,
        transports,
      })),
    ),
  );

/** What only an operation or a transport writes. */
const OPERATION_WORDS: Record<Operation, RegExp> = {
  create:
    /InvoiceLineCreate|invoiceLineCreate|invoice-line-create|INVOICE_LINE_CREATE|CreatedEvent|toCreatedResponse|createInvoiceLine|\.create\.mutate|\bCREATE\b/,
  update:
    /InvoiceLineUpdate|invoiceLineUpdate|invoice-line-update|INVOICE_LINE_UPDATE|UpdatedEvent|toUpdatedResponse|updateInvoiceLine|\.update\(|\.update\.mutate|\bUPDATE\b|\.patch\(/,
  delete:
    /InvoiceLineDelete|invoiceLineDelete|invoice-line-delete|INVOICE_LINE_DELETE|DeletedEvent|toDeletedResponse|deleteInvoiceLine|\.delete\.mutate|\bDELETE\b|@Delete|\.delete\(\)/,
  search:
    /FindByCriteria|find-by-criteria|findByCriteria|ViewModel|ReadRepository|_READ_|FILTER_FIELDS|invoice-lines\.read|toResponse/,
};
const TRANSPORT_WORDS: Record<Transport, RegExp> = {
  rest: /transport\/rest|RestResponse|RestMapper|RestRequest|@nestjs\/swagger|InvoiceLineController|REST_|\bREST\b/,
  graphql:
    /transport\/graphql|Graphql|graphql|GraphQL|GRAPHQL|InvoiceLineResolver/,
  mcp: /transport\/mcp|Mcp|MCP|modelcontextprotocol/,
  trpc: /transport\/trpc|Trpc|tRPC|trpc|TRPC/,
};

const label = ({ operations, transports }: IModel) =>
  `${operations.join(",")} over ${transports.join(",") || "none"}`;

describe("apiTemplates", () => {
  const generated = models.map((model) => ({
    model,
    ...apiTemplates(model),
  }));

  it("refers to no operation or transport that was left out", () => {
    const found: string[] = [];
    for (const { model, files } of generated) {
      const words = [
        ...OPERATIONS.filter((item) => !model.operations.includes(item)).map(
          (item) => OPERATION_WORDS[item],
        ),
        ...TRANSPORTS.filter((item) => !model.transports.includes(item)).map(
          (item) => TRANSPORT_WORDS[item],
        ),
      ];
      for (const { path, content } of files) {
        for (const word of words) {
          const match = word.exec(`${path}\n${content}`);
          if (match) found.push(`${label(model)}: "${match[0]}" in ${path}`);
        }
      }
    }

    assert.deepEqual(found.slice(0, 10), []);
  });

  it("imports only files of the context that it writes", () => {
    const missing: string[] = [];
    for (const { model, files } of generated) {
      const written = new Set(
        files.map(({ path }) => path.replace(/\.ts$/, "")),
      );
      for (const { path, content } of files) {
        for (const [, module] of content.matchAll(/from "([^"]+)";/g)) {
          const target = module!.startsWith("./")
            ? `${path.slice(0, path.lastIndexOf("/"))}${module!.slice(1)}`
            : module!
                .replace(/^@\//, "apps/api/src/")
                .replace(/^\.\.\/src\//, "apps/api/src/");
          const own =
            target.startsWith("apps/api/src/contexts/billing/") ||
            (module!.startsWith("./") && path.includes("/contexts/billing/"));
          if (own && !written.has(target)) {
            missing.push(`${label(model)}: ${module} in ${path}`);
          }
        }
      }
    }

    assert.deepEqual(missing.slice(0, 10), []);
  });

  // The type check of the api rejects them.
  it("declares nothing that it does not read", () => {
    const unused: string[] = [];
    for (const { model, files } of generated) {
      for (const { path, content } of files) {
        const code = stripNonCode(content);
        for (const [, name] of code.matchAll(
          /^\s*(?:async )?(?:const|let|function) (\w+)/gm,
        )) {
          if (code.match(new RegExp(`\\b${name}\\b`, "g"))!.length === 1) {
            unused.push(`${label(model)}: ${name} in ${path}`);
          }
        }
      }
    }

    assert.deepEqual(unused.slice(0, 10), []);
  });

  // Only an update and a delete take one: the type check rejects it unused.
  it("declares the id of the specs only with update or delete", () => {
    for (const { model, files } of generated) {
      const controller = files.find(({ path }) =>
        path.endsWith(".controller.spec.ts"),
      );
      const finds =
        model.operations.includes("update") ||
        model.operations.includes("delete");
      assert.ok(
        finds || !controller?.content.includes("const id = "),
        label(model),
      );
    }
  });

  it("edits the router only with tRPC", () => {
    for (const { model, edits } of generated) {
      assert.equal(
        edits.some(({ path }) => path.endsWith("app-router.constants.ts")),
        model.transports.includes("trpc"),
        label(model),
      );
    }
  });
});
