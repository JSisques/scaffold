# Feature: React web app

Issue: [#26](https://github.com/JSisques/scaffold/issues/26). Branch: `feat/web-app` (from `origin/main` b6247f3).
Adds `apps/web`, the first application that uses `ui-kit` and `react-kit` together.

## Specs

- S1 (#26): "Add a new app named `web` in the monorepo, based on the React framework."
- S2 (#26): "React and Tailwind CSS 4, with both kits connected: providers, session, errors, languages and theme". The session is left for #37 (L2).
- S3 (#26): "One example screen with a list (filters, sort and pages) and a form with the errors of the server"
- S4 (#26): "`packages/ui` is removed, because `ui-kit` replaces it"
- S5 (#26): "start this app with a version that includes it, or follow its table of names from the beginning" (JSisques/eslint-config#93, not released yet: the names of DDD-28 are followed by hand).
- S6 (repo): root `pnpm run check` and `pnpm run test` pass, and no lint rule is turned off.

## Design

Sources: the README of each kit (`../kits/react-kit/README.md`, `../kits/ui-kit/README.md`), and the types in `apps/web/node_modules/@jsisques/*`. File rules: `../eslint-config/docs/ddd.md`, DDD-6, DDD-6b, DDD-9, DDD-14, DDD-22 and DDD-27 to DDD-30, and REACT-2 in `../eslint-config/docs/react.md`. Use Node 26 (`eval "$(fnm env)"; fnm use 26`). `apps/web/package.json` and the lockfile are ready: keep exact versions, and add a dependency only if something here needs it.

**Configuration**

- Vite single page application, because react-kit is client only (its ADR 0004). `vite.config.mts` holds the React and Tailwind plugins, the `@/` alias of `src/` and the Vitest options (jsdom).
- The browser calls `/api`, and the `server` and `preview` proxies of Vite send it to `http://localhost:3000` without the prefix. So the api needs no CORS. In production, whatever serves the files has to do the same: the README says so. No environment variable.
- `tsconfig.json` extends `@repo/typescript-config/react-library.json`, with `module: ESNext`, `moduleResolution: Bundler`, `noEmit`, the alias, and the unused checks of `apps/api`.
- `packages/eslint-config/react.js` (export `./react`): `config({ root })` like `nest.js`, with `react()` and `ddd({ root, api: ["rest"] })` of `@jsisques/eslint-config/react`, prettier, turbo and the browser globals. No rule turned off.
- `apps/web/turbo.json` extends `//` and declares the build output `dist/**`.
- Storybook only because REACT-2 requires a story for each component, screen and layout: `.storybook/main.ts` and `preview.tsx`, with the styles, the languages and a router. Ignore `storybook-static`.

**`src/`**

- `main.tsx` is the composition root: it creates the http client (`baseUrl: "/api"`), the repositories, the handlers and the `QueryClient`, and renders with `createRootErrorHandlers(logger)`.
- `styles.css`: Tailwind, then `@jsisques/ui-kit/theme.css`.
- `src/core/`: the browser `ILogger` that writes to the console (react-kit asks for one of the application), and i18next with the texts of the kit in the namespace `errors` and the ones of the application in `translation`, in English and Spanish, typed with `CustomTypeOptions`. The language comes from `i18next-browser-languagedetector` (saved choice, then browser), falls back to `en`, and `<html lang>` follows it.
- `src/shared/presentation/`:
  - `stores/theme`: `useThemeStore`, zustand with `persist`, with `light` or `dark`; the first time it follows `prefers-color-scheme`. The class `dark` goes on `<html>`.
  - `hooks/`: `useTheme`, `useListUrl` (the React Router adapter of the README of react-kit).
  - `components/`: `ThemeToggle`, `LanguageSelect`, `ErrorMessage` (translated error with a retry button).
  - `layouts/root`: `RootLayout`, the header with the two controls and the outlet inside an `ErrorBoundary` with `useQueryErrorResetBoundary`.
- `src/contexts/notes/`:
  - `domain/`: `NoteViewModel`; `NoteTitleValueObject` and `NoteContentValueObject` with the limits of the api, but without its NUL rule; the read repository (`findByCriteria`) and the write one (`create`), as small interfaces of their own: the ones of ddd-kit need aggregates and `findById`, which nobody uses here.
  - `application/`: the `note-create` command and the `note-find-by-criteria` query with their handlers. Handlers receive their repository in the constructor. There is no bus.
  - `infrastructure/api/rest/`: the responses, the mapper and the two repositories, over the http client of react-kit, with the abort `signal` of the query.
  - `presentation/`: the handlers reach the hooks through `createComposition`. DDD-30 does not let a hook import a provider and DDD-28 allows one export for each file, so put it in a file directly in `src/contexts/notes/` if the lint accepts it. `useNoteList` (`usePaginatedQuery`), `useNoteCreate` (`meta.invalidates`), the components and `NoteListScreen`.
- The screen: a text filter by title, a table with `SortableHead` for title and date, `Pagination`, and the loading, empty and error states. The URL owns the state of the list. Defaults: 20 per page, newest first when the URL has no sort only if the list state of react-kit allows it simply; otherwise leave the order of the api.
- The form, in a `Dialog` of ui-kit: title and content (a `textarea`, styled like `Input`, because ui-kit has none). `required` and `maxLength` rules of react-hook-form with the limits of the value objects. After a success it closes and the list is refreshed. Server errors: `setServerErrors(form, translateIssues(t, error))`, and when it returns `false`, `translateError` at the level of the form.
- Fact checked against the api: a value the domain rejects answers 400 `INVALID_STRING` without `errors`, so it says no field and goes to the form (a NUL character in the title does it). Only a body with a wrong shape answers `INVALID_REQUEST` with `errors[].pointer`, such as `#/content`.
- No session, no authentication, no Docker image: out of scope (L2; the issue does not ask for the image).
- Export names follow the table of DDD-28.

## Tasks

- [x] T1 (S1, S2, S5, S6): the app with its configuration, providers, errors, languages and theme. Route: worker (context backstop).
- [x] T2 (S3, S5, S6): the `notes` context with the list and the form. Route: the same worker.
- [x] T3 (S4): remove `packages/ui` and update the READMEs. Route: the same worker.
- [x] T4 (S1-S6): check in the browser against the real api. Route: inline.

## Log

- L1 (user, verbatim): "Tenemos que hacer esta issue https://github.com/JSisques/scaffold/issues/26"
- L2 (user choice): "Dejar la sesión para #37". "Esta entrega conecta providers, errores, idiomas y tema. La sesión se añade a los criterios de #37, así que la #26 queda incompleta en ese punto."
- L3 (deviation): the lint does not let a hook import a file directly in a context, so `createComposition` is in `src/core/dependencies/` and each context adds its type.
- L4 (deviation): `CustomTypeOptions` breaks the rule of the `I` prefix, so the keys of the texts are not typed. A test checks that both languages have the same ones.
- L5 (deviation): in eslint-config 3.1.0 the spec and the story of a screen, a layout or a store cannot import it, although REACT-2 requires them. They use `vi.importActual` and `import.meta.glob` until the rule is fixed there.
- L6 (evidence): `pnpm run check` and `pnpm run test` pass with Node 26: 34 tests in the web and 77 in the api. In the browser, against the real api with PostgreSQL: sort, pages, back, filter, empty list, required title, a 400 without a field, a note created, the api out of reach, language and theme kept after a reload. The 8 stories render.
