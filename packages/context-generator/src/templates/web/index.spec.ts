import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  OPERATIONS,
  WEB_CLIENTS,
  type IField,
  type IModel,
  type Operation,
  type WebClient,
} from "../../model/model.ts";
import { toName } from "../../model/names.ts";
import { stripNonCode } from "../../output/imports.ts";
import { webTemplates } from "./index.ts";

/** With and without a field to search, to name a record and to change. */
const FIELD_SETS: IField[][] = [
  [
    { name: "title", type: "string", optional: false, min: 2, max: 120 },
    { name: "comment", type: "string", optional: true },
    { name: "quantity", type: "integer", optional: false },
    { name: "discount", type: "number", optional: true, min: 0, max: 10 },
    { name: "paid", type: "boolean", optional: false },
    { name: "urgent", type: "boolean", optional: true },
    { name: "dueAt", type: "date", optional: true },
    { name: "issuedAt", type: "date", optional: false },
  ],
  [{ name: "done", type: "boolean", optional: false }],
  [{ name: "body", type: "string", optional: true }],
  [{ name: "score", type: "integer", optional: false, min: 5, max: 5 }],
];

const subsets = <T>(items: readonly T[]): T[][] =>
  items.reduce<T[][]>(
    (all, item) => [...all, ...all.map((subset) => [...subset, item])],
    [[]],
  );

/** Every combination with search, which the web app needs, and each client. */
const models: (IModel & { web: WebClient })[] = subsets(OPERATIONS)
  .filter((operations) => operations.includes("search"))
  .flatMap((operations) =>
    WEB_CLIENTS.flatMap((web) =>
      FIELD_SETS.map((fields) => ({
        context: toName("billing"),
        entity: toName("invoice-line"),
        plural: toName("invoice-lines"),
        fields,
        operations,
        transports: [web],
        web,
      })),
    ),
  );

/** What only an operation or a client writes. */
const OPERATION_WORDS: Record<Exclude<Operation, "search">, RegExp> = {
  create:
    /InvoiceLineCreate|invoiceLineCreate|invoice-line-create|INVOICE_LINE_CREATE|createInvoiceLine|INewInvoiceLine|\.post\b|create: \{ mutate|\.create\.mutate|New invoice line|Crear|"Create"/,
  update:
    /InvoiceLineUpdate|invoiceLineUpdate|invoice-line-update|INVOICE_LINE_UPDATE|updateInvoiceLine|\.patch\b|update: \{ mutate|\.update\.mutate|dirtyFields|Edit\b|Editar|Save\b/,
  delete:
    /InvoiceLineDelete|invoiceLineDelete|invoice-line-delete|INVOICE_LINE_DELETE|deleteInvoiceLine|\.delete\b|delete: \{ mutate|\.delete\.mutate|AlertDialog|Delete\b|Eliminar/,
};
const CLIENT_WORDS: Record<WebClient, RegExp> = {
  rest: /api\/rest|httpClient|RestResponseDto|api\.types/,
  trpc: /api\/trpc|trpcClient|AppRouter|@trpc/,
  graphql: /api\/graphql|graphqlClient|graphql\.types|_MUTATION\b|_QUERY\b/,
};

const label = ({ operations, web, fields }: IModel) =>
  `${operations.join(",")} with ${web} and ${fields.map(({ name }) => name).join(",")}`;

const keys = (texts: object, prefix = ""): string[] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "object"
      ? keys(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );

describe("webTemplates", () => {
  const generated = models.map((model) => ({
    model,
    ...webTemplates(model, model.web, { e2e: true }),
  }));

  it("refers to no operation or client that was left out", () => {
    const found: string[] = [];
    for (const { model, files } of generated) {
      const words = [
        ...(["create", "update", "delete"] as const)
          .filter((item) => !model.operations.includes(item))
          .map((item) => OPERATION_WORDS[item]),
        ...WEB_CLIENTS.filter((item) => item !== model.web).map(
          (item) => CLIENT_WORDS[item],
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
        files.map(({ path }) => path.replace(/\.tsx?$/, "")),
      );
      for (const { path, content } of files) {
        for (const [, module] of content.matchAll(/from "([^"]+)";/g)) {
          const target = module!.startsWith("./")
            ? `${path.slice(0, path.lastIndexOf("/"))}${module!.slice(1)}`
            : module!.replace(/^@\//, "apps/web/src/");
          const own = target.startsWith("apps/web/src/contexts/billing/");
          if (own && !written.has(target)) {
            missing.push(`${label(model)}: ${module} in ${path}`);
          }
        }
      }
    }

    assert.deepEqual(missing.slice(0, 10), []);
  });

  it("has every text that it reads, the same in both languages", () => {
    for (const { model, files } of generated) {
      const [en, es] = ["en", "es"].map((language) =>
        keys(
          JSON.parse(
            files.find(({ path }) => path.endsWith(`i18n/${language}.json`))!
              .content,
          ) as object,
          "billing.",
        ),
      );
      const read = files.flatMap(({ content }) =>
        [...content.matchAll(/\bt\(\s*"(billing\.[\w.]+)"/g)].map(
          ([, key]) => key!,
        ),
      );

      assert.deepEqual(es, en, label(model));
      assert.deepEqual([...new Set(read)].sort(), en!.sort(), label(model));
    }
  });

  // The type check and the lint of the apps reject them.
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

  it("has a search box only with a string that the api filters", () => {
    for (const { model, files } of generated) {
      const searches = model.fields.some(
        ({ type, max }) => type === "string" && max !== undefined,
      );
      assert.equal(
        files.some(({ content }) => content.includes("useTextFilter(")),
        searches,
        label(model),
      );
    }
  });

  it("writes the text of a missing record only with update or delete", () => {
    for (const { model, edits } of generated) {
      assert.equal(
        edits.filter(({ path }) => path.includes("shared/i18n/")).length,
        model.operations.some((item) => item === "update" || item === "delete")
          ? 2
          : 0,
        label(model),
      );
    }
  });
});
