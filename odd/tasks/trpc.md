# Feature: tRPC in the api and in the web app

Issues: [#98](https://github.com/JSisques/scaffold/issues/98) and [#99](https://github.com/JSisques/scaffold/issues/99). Worktree: `../scaffold-trpc`. Branches: `feat/api-trpc` (from `origin/main` 10a0663) and `feat/web-trpc` on top of it.
The text of each issue, with its acceptance criteria, is the complete specification.

## Specs

#98, acceptance criteria:

- S1: "`notes.create` and `notes.findByCriteria` give the same result, and the same codes of error, as REST"
- S2: "A page over the limit, and a title that is not valid, are rejected as in REST"
- S3: "A batch over the limit runs nothing"
- S4: "The subscription gets a note created with any transport, and closes when the client leaves"
- S5: "Anyone can call it until #37, as MCP, and that is written next to the option. #37 covers tRPC too"
- S6: "The limit of #81 and the metrics of #83 cover it, if they are already done" (they are not: nothing to do)
- S7: "Removing its lines, its folder and its dependencies leaves an api that passes its checks, which #29 needs"
- S8: "The README says that a subscription only gets the notes created in its own replica"
- S9: "`pnpm run check`, the unit tests and the e2e tests pass"
- S10: "The api exports the compiled types, with `exports` in its `package.json` and `import type` in the web app." "To check first: that `tsc-alias` also rewrites the `.d.ts`, and that they do not need the dependencies of the api."

#99, acceptance criteria:

- S11: "With tRPC, the screen of notes lists, filters, changes page and creates a note, checked in a browser against the api"
- S12: "The types of the input and of the response come from `AppRouter`: changing a field in the api breaks `check-types` in the web app"
- S13: "An error looks the same with both clients, also the one of a field in the form"
- S14: "The components and the screens do not know which client is in use"
- S15: "The build of the web app has no code of the api, and none of the client that is not used"
- S16: "`/api` is still the only prefix that the proxy sends to the api"
- S17: "Removing either of the two leaves a web app that passes its checks"
- S18: "`pnpm run check` and `pnpm run test` pass"
- S19: "The hooks import one of the two, REST by default. To change it, only the import in the hooks changes"

## Design

Sources: `git show origin/main:README.md` in `../kits/nestjs-kit` (section `/trpc`), `../kits/react-kit` (section `/trpc`), and `../eslint-config` (`docs/ddd.md`, `docs/contexts.md`). Use Node 26 (`eval "$(fnm env)"; fnm use 26`). Exact versions: nestjs-kit 0.4.0, ddd-kit 0.8.0, eslint-config 3.3.0, react-kit 0.3.0, `@trpc/server` and `@trpc/client` 11.37.2. Keep `minimumReleaseAgeExclude` of `pnpm-workspace.yaml` in sync. No lint rule is turned off.

**Api (T1)**

- `transport/trpc/`: `schemas/`, `dtos/` and `mappers/note-trpc/` mirror MCP (already written, not checked), and `routers/note/note.router.ts` has `create`, `findByCriteria` and the subscription `created`. Built with `trpc.publicProcedure` or `trpc.procedure`: use `trpc.procedure`, so that #37 closes it only by removing `allowAnonymous`.
- `NoteRouter` is also the `@EventHandler(NoteCreatedEvent)`: eslint-config has no other folder for it inside `transport/trpc/`, and so the transport is removed as one folder. It gives the event to an `EventEmitter` (no limit of listeners), and the subscription reads it with `on(emitter, name, { signal })`. The events are published after the commit, so any transport reaches it.
- The subscription answers the same `NoteTrpcResponseDto` as the list, so the mapper gets a method that builds it from the event (`data` and the aggregate version).
- The list of routers and `export type AppRouter = TrpcRouterOf<typeof routers>` are in one small file of `src/` that the lint accepts, imported by `app.module.ts`. `package.json` exports only its compiled type (`exports` with `types`, nothing to run), and `check-dist-aliases.mjs` already reads the `.d.ts`.
- `TrpcModule.forRoot({ routers, maxBatchSize: 10, maxSubscriptions: 5, allowAnonymous: true })`, in its own `// tRPC` group, with the comment about #37.
- `apps/api/turbo.json` declares the output `dist/**` of `build`: without it a cached build does not restore the types.
- `test/notes-trpc.e2e-spec.ts` uses the real `@trpc/client` (development dependency): S1 to S4. For S1 and S2 it compares with the answer of REST, for each error of `notes-rest.e2e-spec.ts` that can be expressed. For S4 the note is created with REST, and the close is observed in the server.
- MCP batches are refused since nestjs-kit 0.4.0: `test/notes-mcp.e2e-spec.ts` stays as it is.
- READMEs: the api (list of transports, open endpoints, section "tRPC" with a curl, the subscription and its replica (S8), the types for the web app, structure, "Remove a transport") and the root one.

**Web (T2)**

- `@repo/api` (`workspace:*`), `@trpc/server` are development dependencies, only for types; `@trpc/client` is a dependency. `@trpc/tanstack-react-query` is not needed: the hooks receive functions. In Turborepo, `check-types` and `lint` of the web app wait for `^build`.
- S15 and S19 together: if `main.tsx` creates both clients, both are always in the build. So each client is a module of `src/core/dependencies/` (`http-client.ts`, `trpc-client.ts`), and `api/rest/note/note.rest.ts` and `api/trpc/note/note.trpc.ts` import their own. `IDependencies` keeps `http` and `trpc` as optional, only for specs and stories: `findNotes({ http = httpClient }, criteria, signal)`. The hooks give the whole object of `useDependencies()`, so they do not name a client. `main.tsx` only gives the logger.
- `trpc-client.ts`: `createProblemDetailsClient<AppRouter>` with `httpBatchLink(httpLinkOptions({ url: "/api/trpc", maxItems: 10 }))`, where 10 is the `maxBatchSize` of the api.
- `note.trpc.ts` exports the same names as `note.rest.ts`; its types come from `AppRouter` with `inferRouterInputs` and `inferRouterOutputs`.
- S17: the specs and stories of the hooks, components, screens and `app.spec.tsx` give fakes that work with either client, so that they pass when only the import in the hooks changes. Only `note.rest.spec.ts` and `note.trpc.spec.ts` know the format of their client. The lines of each client are together, so that they can be removed.
- README of the web app: how to choose, when each one is better, how to remove the other.

## Tasks

- [x] T1 (S1-S10): serve tRPC in the api. Route: worker (context backstop).
- [x] T2 (S11-S19): the tRPC client of the web app. Route: worker (context backstop).

## Log

- L1 (user, verbatim): "En un worktree propio haz la issue 98 y 99"
- L2 (user, verbatim): "Continua, se está publicando la v0.4.0 del nestjs kit"
- L3 (evidence): nestjs-kit 0.4.0 is in npm. The router is also the event handler, and the clients of the web app are modules: see "Design".
- L4 (evidence, T1): `pnpm run check`, `pnpm run test`, 86 e2e tests and the image of the api pass with Node 26. A copy without tRPC, made with the steps of the README, passes `check-types`, `lint`, `test` and `build`. The `.d.ts` have no `@/`, and a consumer gets real types: TypeScript finds the packages of the api through the link of the workspace, so the web app needs none of them.
- L5 (deviation, T1): the list of routers is `src/app-router.constants.ts`, because the lint rejects a constant in another file of `src/`. An error of criteria names its place in the object (`pagination.pageSize`), as MCP, and not in the query string, as REST.
- L6 (review, T1): the native review approved the commit, with advice that is not blocking. The independent verifier found two defects. The e2e of tRPC used REST and GraphQL, so removing either broke it: the comparison with REST is now `test/notes-trpc-rest.e2e-spec.ts`. The README also says what a disconnected client misses, and that the limit of subscriptions is for each IP address. #37 now names tRPC.
- L7 (T1): with a subscription open, the api took 10 seconds to stop. Apollo closed the HTTP server first, in `onModuleDestroy`, and waited; nestjs-kit ends the subscriptions later, in `beforeApplicationShutdown`. `stopOnApplicationShutdown` of `GraphqlModule` stops Apollo after them, and an e2e test covers it.
- L8 (evidence, T2): in copies, the web app passes `check` and `test` with the hooks on tRPC, without tRPC and without REST. The build has only the client in use, and nothing of the api. Renaming a field of the DTO of the api breaks `check-types`.
- L9 (evidence, T2): in Chromium, against the api with PostgreSQL, the same script gives the same result with each client: list, page 2, filter, a note created, an error on the form, an error on the title, and the api out of reach. Every call goes to `/api`.
- L10 (follow-up): JSisques/nestjs-kit#98 asks the kit to set `stopOnApplicationShutdown` by default, and #107 removes it from here then.
