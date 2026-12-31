/** A repository with only what the generator reads, in a temp directory. */
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const FILES: Record<string, string> = {
  "apps/api/src/contexts/contexts.module.ts": `import { Module } from "@nestjs/common";
import { NotesModule } from "./notes/notes.module";

const CONTEXT_MODULES = [
  // Example context
  NotesModule,
];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
`,
  "apps/api/src/app-router.constants.ts": `import { NoteRouter } from "./contexts/notes/transport/trpc/routers/note/note.router";

export const APP_ROUTER = { notes: NoteRouter };
`,
  "apps/api/src/core/openapi/list-criteria.decorator.ts": "",
  "apps/api/src/core/graphql/root.resolver.ts": "",
  "apps/api/src/core/core.module.ts": "McpModule.forRoot();\n",
  "apps/api/src/contexts/notes/domain/aggregates/note/note.aggregate.ts": "",
  "apps/api/src/contexts/notes/transport/rest/controllers/note/note.controller.ts": `@Controller("notes")
export class NoteController {}
`,
  "apps/api/src/contexts/reports/application/constants/report-permissions/report-permissions.constants.ts": `export const REPORT_PERMISSIONS = { write: "report-runs.write" };
`,
  "apps/worker/src/contexts/jobs/domain/aggregates/job-run/job-run.aggregate.ts":
    "",
  "apps/web/src/contexts/dashboard/index.ts": "",
  "apps/web/src/app.tsx": `import { BrowserRouter, Route, Routes } from "react-router";
import { NoteListScreen } from "@/contexts/notes/screens/note-list/note-list.screen";
import { RootLayout } from "@/shared/layouts/root/root.layout";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<NoteListScreen />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
`,
  "apps/web/src/i18n.ts": `import notesEn from "@/contexts/notes/i18n/en.json";
import notesEs from "@/contexts/notes/i18n/es.json";
import sharedEn from "@/shared/i18n/en.json";
import sharedEs from "@/shared/i18n/es.json";

const en = { ...sharedEn, notes: notesEn };
const es = { ...sharedEs, notes: notesEs };
`,
  "apps/web/src/shared/i18n/en.json": `{
  "app": { "name": "Scaffold" },
  "errors": { "NOTE_NOT_FOUND": "Gone", "SIGN_IN_FAILED": "No" }
}
`,
  "apps/web/src/shared/i18n/es.json": `{
  "app": { "name": "Scaffold" },
  "errors": { "NOTE_NOT_FOUND": "Gone", "SIGN_IN_FAILED": "No" }
}
`,
  "apps/web/src/core/dependencies/http-client.ts": "",
  "apps/web/src/core/dependencies/trpc-client.ts": "",
  "apps/web/src/core/dependencies/graphql-client.ts": "",
  "apps/e2e/tests/session.ts": "",
  "apps/api/docker-compose.yml": `services:
  provider:
    environment:
      JSON_CONFIG: |
        { "match": "reader", "claims": { "scope": "notes.read" } }
        { "match": "*", "claims": { "scope": "notes.read notes.write" } }
`,
  "infra/kubernetes/overlays/local/provider.yaml": `value: |
  { "match": "*", "claims": { "scope": "notes.read notes.write" } }
`,
  "apps/api/test/fake-provider.ts": `const DEFAULT_CLAIMS = {
  sub: "user-1",
  scope: "notes.read notes.write",
};
`,
};

export function fixture(files: Record<string, string> = FILES): string {
  const root = mkdtempSync(join(tmpdir(), "context-generator-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** Every file of a folder with its content, to see that nothing changed. */
export const snapshot = (root: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((path) => statSync(join(root, path)).isFile())
      .sort()
      .map((path) => [path, readFileSync(join(root, path), "utf8")]),
  );
