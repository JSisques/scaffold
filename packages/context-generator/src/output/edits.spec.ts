import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { describe, it } from "node:test";
import { GeneratorError } from "../model/model.ts";
import { FILES, fixture, snapshot } from "../testing/fixture.ts";
import {
  appRouteEdit,
  appRouterEdit,
  contextsModuleEdit,
  i18nEdit,
  notFoundEdits,
  scopeEdits,
} from "./edits.ts";
import { write } from "./writer.ts";

const billing = contextsModuleEdit({ kebab: "billing", pascal: "Billing" });
const router = appRouterEdit("invoices", "InvoiceRouter", "./contexts/x");
const [compose, kubernetes, fake] = scopeEdits(["a.read"], ["a.write"]);

describe("contextsModuleEdit", () => {
  it("adds the module after the others", () => {
    const edited = billing.apply(`import { Module } from "@nestjs/common";
import { NotesModule } from "./notes/notes.module";

const CONTEXT_MODULES = [
  // Example context
  NotesModule
];
`);

    assert.match(
      edited,
      /notes\.module";\nimport \{ BillingModule \} from "\.\/billing\/billing\.module";\n/,
    );
    assert.match(edited, /NotesModule,\n {2}BillingModule,\n\];/);
  });

  it("adds it to an empty list", () => {
    const edited = billing.apply(`import { Module } from "@nestjs/common";

const CONTEXT_MODULES = [];
`);

    assert.match(edited, /const CONTEXT_MODULES = \[\n {2}BillingModule,\n\];/);
  });

  it("adds it after an item with a comment, in a list with its type", () => {
    const edited =
      billing.apply(`import { Module, type Type } from "@nestjs/common";

const CONTEXT_MODULES: Type[] = [
  NotesModule, // setup:if notes
];
`);

    assert.match(
      edited,
      /NotesModule, \/\/ setup:if notes\n {2}BillingModule,\n\];/,
    );
  });

  it("aborts without its list", () => {
    assert.throws(() => billing.apply("export {};\n"), /Cannot edit/);
  });
});

describe("appRouterEdit", () => {
  it("adds the router to the others", () => {
    const edited = router.apply(
      `import { NoteRouter } from "./note";

export const APP_ROUTER = { notes: NoteRouter };
`,
    );

    assert.match(edited, /import \{ InvoiceRouter \} from "\.\/contexts\/x";/);
    assert.match(
      edited,
      /notes: NoteRouter,\n {2}invoices: InvoiceRouter,\n\};/,
    );
  });

  it("adds it to an empty object, also without imports", () => {
    assert.equal(
      router.apply("export const APP_ROUTER = {};\n"),
      `import { InvoiceRouter } from "./contexts/x";

export const APP_ROUTER = {
  invoices: InvoiceRouter,
};
`,
    );
  });
});

describe("scopeEdits", () => {
  it("gives the reader only the read permission", () => {
    assert.equal(
      compose!.apply(
        `{ "match": "reader", "claims": { "scope": "n.read" } }
{ "match": "*", "claims": { "scope": "n.read n.write" } }`,
      ),
      `{ "match": "reader", "claims": { "scope": "n.read a.read" } }
{ "match": "*", "claims": { "scope": "n.read n.write a.read a.write" } }`,
    );
    assert.equal(
      fake!.apply('const DEFAULT_CLAIMS = {\n  scope: "n.read",\n};'),
      'const DEFAULT_CLAIMS = {\n  scope: "n.read a.read a.write",\n};',
    );
  });

  it("works with empty lists of permissions", () => {
    assert.equal(
      kubernetes!.apply('{ "match": "*", "claims": { "scope": "" } }'),
      '{ "match": "*", "claims": { "scope": "a.read a.write" } }',
    );
    assert.equal(
      fake!.apply('const DEFAULT_CLAIMS = { scope: "" };'),
      'const DEFAULT_CLAIMS = { scope: "a.read a.write" };',
    );
  });

  it("aborts without a scope", () => {
    assert.throws(() => compose!.apply("services: {}"), /Cannot edit/);
    assert.throws(() => fake!.apply("export {};"), /Cannot edit/);
  });
});

describe("write", () => {
  const file = { path: "apps/api/src/new.ts", content: "export const a=1\n" };

  it("formats the files and skips the edit of a missing one", async () => {
    const root = fixture({ ".prettierignore": "" });

    const written = await write(root, { files: [file], edits: [billing] });

    assert.deepEqual(written, [file.path]);
    assert.equal(snapshot(root)[file.path], "export const a = 1;\n");
    rmSync(root, { recursive: true });
  });

  it("writes nothing when an edit does not find its place", async () => {
    const root = fixture({
      "apps/api/src/contexts/contexts.module.ts": "export {};\n",
    });
    const before = snapshot(root);

    await assert.rejects(
      write(root, { files: [file], edits: [billing] }),
      /Cannot edit/,
    );
    assert.deepEqual(snapshot(root), before);
    rmSync(root, { recursive: true });
  });

  it("does not replace a file that exists", async () => {
    const root = fixture({ [file.path]: "mine\n" });

    await assert.rejects(
      write(root, { files: [file], edits: [] }),
      /already exists/,
    );
    assert.equal(snapshot(root)[file.path], "mine\n");
    rmSync(root, { recursive: true });
  });
});

describe("appRouteEdit", () => {
  const edit = appRouteEdit(
    "invoice-lines",
    "InvoiceLineListScreen",
    "@/contexts/billing/screens/invoice-line-list/invoice-line-list.screen",
  );
  const route =
    '<Route path="invoice-lines" element={<InvoiceLineListScreen />} />';

  it("adds the route inside the layout, with its import", () => {
    const content = edit.apply(FILES["apps/web/src/app.tsx"]!);

    assert.match(content, /import \{ InvoiceLineListScreen \} from/);
    const at = content.indexOf(route);
    assert.ok(at > content.indexOf("<Route element={<RootLayout />}>"));
    assert.ok(at < content.indexOf("</Route>"));
    assert.match(content, /<Route index element=\{<NoteListScreen \/>\} \/>/);
  });

  it("adds it to a layout left without routes", () => {
    for (const layout of [
      "<Route element={<RootLayout />}>\n        </Route>",
      "<Route element={<RootLayout />}></Route>",
      "<Route element={<RootLayout />} />",
    ]) {
      const content = edit.apply(
        `<Routes>\n        ${layout}\n      </Routes>\n`,
      );

      assert.ok(content.includes(route), layout);
      assert.ok(content.indexOf(route) < content.indexOf("</Route>"), layout);
    }
  });

  it("refuses a file without the layout", () => {
    assert.throws(() => edit.apply("<Routes />"), GeneratorError);
  });
});

describe("i18nEdit", () => {
  const edit = i18nEdit({ kebab: "billing", camel: "billing" });

  it("imports the texts and adds them to both languages", () => {
    const content = edit.apply(FILES["apps/web/src/i18n.ts"]!);

    assert.match(
      content,
      /import billingEn from "@\/contexts\/billing\/i18n\/en.json";/,
    );
    assert.match(content, /import billingEs from/);
    assert.match(content, /notes: notesEn,\s+billing: billingEn,\s+\};/);
    assert.match(content, /notes: notesEs,\s+billing: billingEs,\s+\};/);
  });

  it("adds them without another context", () => {
    const content = edit.apply(
      "const en = { ...sharedEn };\nconst es = { ...sharedEs };\n",
    );

    assert.match(content, /\.\.\.sharedEn,\s+billing: billingEn,/);
    assert.match(content, /\.\.\.sharedEs,\s+billing: billingEs,/);
  });

  it("refuses a file without the texts of a language", () => {
    assert.throws(
      () => edit.apply("const en = { ...sharedEn };\n"),
      GeneratorError,
    );
  });
});

describe("notFoundEdits", () => {
  const [en, es] = notFoundEdits("INVOICE", "invoice");

  it("adds the text of the error in each language, in order", () => {
    assert.equal(en!.path, "apps/web/src/shared/i18n/en.json");
    const errors = JSON.parse(en!.apply(FILES[en!.path]!)).errors;

    assert.equal(errors.INVOICE_NOT_FOUND, "This invoice no longer exists.");
    assert.deepEqual(Object.keys(errors), [
      "INVOICE_NOT_FOUND",
      "NOTE_NOT_FOUND",
      "SIGN_IN_FAILED",
    ]);
    assert.equal(
      JSON.parse(es!.apply(FILES[es!.path]!)).errors.INVOICE_NOT_FOUND,
      "Este elemento ya no existe.",
    );
  });

  it("refuses a file without errors, or that is not JSON", () => {
    assert.throws(() => en!.apply("{}"), GeneratorError);
    assert.throws(() => en!.apply("nope"), GeneratorError);
  });
});
