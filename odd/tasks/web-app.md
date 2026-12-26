# Feature: React web app

Issue: [#26](https://github.com/JSisques/scaffold/issues/26). Branch: `feat/web-app` (from `origin/main` b6247f3).
Adds `apps/web`, the first application that uses `ui-kit` and `react-kit` together.

## Specs

- S1 (#26): "Add a new app named `web` in the monorepo, based on the React framework."
- S2 (#26): "React and Tailwind CSS 4, with both kits connected: providers, session, errors, languages and theme". The session is left for #37 (L2).
- S3 (#26): "One example screen with a list (filters, sort and pages) and a form with the errors of the server"
- S4 (#26): "`packages/ui` is removed, because `ui-kit` replaces it"
- S5 (#26): "start this app with a version that includes it, or follow its table of names from the beginning" (JSisques/eslint-config#93, in 3.2.0).
- S7 (user, L8; #92, #87): "solo en la api si y en elfront separado por contextos", "prefiero historias en todo lo que se pueda ver, componentes, screens, layouts etc etc". `notes` has no DDD layers, and specs and stories import their own file normally.
- S6 (repo): root `pnpm run check` and `pnpm run test` pass, and no lint rule is turned off.

## Design

Sources: the README of each kit (`../kits/react-kit/README.md`, `../kits/ui-kit/README.md`), and the types in `apps/web/node_modules/@jsisques/*`. File rules: `../eslint-config/docs/contexts.md`. Use Node 26 (`eval "$(fnm env)"; fnm use 26`). `apps/web/package.json` and the lockfile are ready: keep exact versions, and add a dependency only if something here needs it.

**Configuration**

- Vite single page application, because react-kit is client only (its ADR 0004). `vite.config.mts` holds the React and Tailwind plugins, the `@/` alias of `src/` and the Vitest options (jsdom).
- The browser calls `/api`, and the `server` and `preview` proxies of Vite send it to `http://localhost:3000` without the prefix. So the api needs no CORS. In production, whatever serves the files has to do the same: the README says so. No environment variable.
- `tsconfig.json` extends `@repo/typescript-config/react-library.json`, with `module: ESNext`, `moduleResolution: Bundler`, `noEmit`, the alias, and the unused checks of `apps/api`.
- `packages/eslint-config/react.js` (export `./react`): `config({ root })` like `nest.js`, with `react()` and `contexts({ root })` of `@jsisques/eslint-config/react`, prettier, turbo and the browser globals. No rule turned off.
- `apps/web/turbo.json` extends `//` and declares the build output `dist/**`.
- Storybook only because CTX-4 requires a story for each component, screen and layout: `.storybook/main.ts` and `preview.tsx`, with the styles, the languages and a router. Ignore `storybook-static`.

**`src/`** (L8; the rules are in `../eslint-config/docs/contexts.md`, CTX-1 to CTX-6)

- `packages/eslint-config/react.js` uses `contexts({ root })` of 3.2.0. `nest.js` stays on 3.1.0 through an alias, because the api adopts the new rules in #70 and #71. Do not touch `apps/api`.
- Files directly in `src/` wire the application: `main.tsx` (http client with `baseUrl: "/api"`, logger, `QueryClient`, `createRootErrorHandlers`), `app.tsx` (providers and routes) and `i18n.ts`.
- `i18n.ts` starts i18next and joins the texts: the ones of `shared/i18n/` at the first level and the ones of each context under its name, `{ ...shared, notes }`, so two contexts cannot collide. The ones of react-kit stay in the namespace `errors`. The behavior of the languages does not change. Its test checks that both languages have the same keys.
- `core/`: `logger`, `dependencies` (only `logger` and `http`; a context adds nothing) and `testing/test-providers`, which receives a fake `http`.
- `shared/`: `components/` (`ThemeToggle`, `LanguageSelect`, `ErrorMessage`), `hooks/` (`useTheme`, `useListUrl`), `layouts/root`, `stores/theme` and `i18n/`.
- `contexts/notes/`:
  - `api/rest/note/note.rest.ts`: `findNotes(http, criteria, signal)` and `createNote(http, note)`, with `INote` (`createdAt` is the text of the api), `INewNote` and the answer of the creation. The page is `IPageData<INote>` of ddd-kit. No class, no mapper.
  - `hooks/`: `useNoteList` and `useNoteCreate` take `http` from `useDependencies` and call those functions.
  - `components/`: `NoteTable` formats the date, and `NoteCreateDialog` has the `required` and `maxLength` rules (120 and 10000, as in the api), only as a help: the api decides.
  - `screens/note-list` and `i18n/en.json`, `es.json`.
- No `domain`, `application`, `infrastructure` or `presentation` folder, no value object, command, handler, repository, token or `<name>.dependencies.ts`.
- Specs and stories import their own file with a normal `import`. The spec of `useThemeStore` loads the store again in each test with a normal dynamic `import()`. No `vi.importActual` and no `import.meta.glob`.
- What the user sees and does is the same as before, so the assertions of the existing tests stay, moved to their new place. A test of something that no longer exists goes away.
- No session, no authentication, no Docker image: out of scope (L2; the issue does not ask for the image).
- Fact checked against the api: a value the domain rejects answers 400 `INVALID_STRING` without `errors`, so it goes to the form (a NUL character in the title does it).

## Tasks

- [x] T1 (S1, S2, S5, S6): the app with its configuration, providers, errors, languages and theme. Route: worker (context backstop).
- [x] T2 (S3, S5, S6): the `notes` context with the list and the form. Route: the same worker.
- [x] T3 (S4): remove `packages/ui` and update the READMEs. Route: the same worker.
- [x] T4 (S1-S6): check in the browser against the real api. Route: inline.
- [x] T5 (S2, S3, S5-S7): reorder `apps/web` by contexts with eslint-config 3.2.0. Route: worker (context backstop).
- [x] T6 (S7): check again in the browser against the real api. Route: inline.

## Log

- L1 (user, verbatim): "Tenemos que hacer esta issue https://github.com/JSisques/scaffold/issues/26"
- L2 (user choice): "Dejar la sesión para #37". "Esta entrega conecta providers, errores, idiomas y tema. La sesión se añade a los criterios de #37, así que la #26 queda incompleta en ese punto."
- L3 (deviation): the lint does not let a hook import a file directly in a context, so `createComposition` is in `src/core/dependencies/` and each context adds its type.
- L4 (deviation): `CustomTypeOptions` breaks the rule of the `I` prefix, so the keys of the texts are not typed. A test checks that both languages have the same ones.
- L5 (deviation): in eslint-config 3.1.0 the spec and the story of a screen, a layout or a store cannot import it, although REACT-2 requires them. They use `vi.importActual` and `import.meta.glob` until the rule is fixed there.
- L6 (evidence): `pnpm run check` and `pnpm run test` pass with Node 26: 34 tests in the web and 77 in the api. In the browser, against the real api with PostgreSQL: sort, pages, back, filter, empty list, required title, a 400 without a field, a note created, the api out of reach, language and theme kept after a reload. The 8 stories render.
- L7 (user, on the pull request): "Should we have value objects in the frontend too?", "Why we do not use the extends IReadRepository?"
- L8 (user): "MMmm quiza sea mejor solo en la api si y en elfront separado por contextos"; "No, prefiero historias en todo lo que se pueda ver, componentes, screens, layouts etc etc". Decided in JSisques/eslint-config#102 and released in 3.2.0. It replaces the design of L3 to L5.
- L9 (user): "cambia la web para que acepte el formato del eslint y el resto ya lo haré en sesiones más aelante". The api stays on 3.1.0: with 3.2.0 its lint gives 5 errors, which are #70 and #71.
- L10 (evidence): with eslint-config 3.2.0 in the web, `pnpm run check` and `pnpm run test` pass without cache: 28 tests in the web and 77 in the api. The tests of the deleted classes went away. The same browser check as L6 passes against the real api, and the 8 stories render. `notes` has 17 files instead of 41.
- L11 (deviation): a component cannot import `api/`, so `NoteTable` declares the row that it shows, and `NOTE_QUERY_RESOURCE` is in `note.rest.ts`, because a hook file exports only its hook.
