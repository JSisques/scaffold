# Feature: GraphQL client of the web app

Issue: [#109](https://github.com/JSisques/scaffold/issues/109). Branch: `feat/web-graphql` (from `origin/main` d6c0343).
The web app can call the notes over GraphQL, with the same functions as REST and tRPC.

## Specs

- S1 (#109): "With GraphQL, the screen of notes lists, filters, sorts, changes page and creates a note, checked in a browser against the api"
- S2 (#109): "An error looks the same with the three clients, also the one of a field in the form"
- S3 (#109): "The components and the screens do not know which client is in use". "The hooks keep REST by default. To use GraphQL, only their import changes."
- S4 (#109): "The build of the web app has none of the code of the clients that are not used"
- S5 (#109): "`/api` is still the only prefix that the proxy sends to the api"
- S6 (#109): "Removing any of the three, or any two, leaves a web app that passes its checks"
- S7 (#109): "`pnpm run check` and `pnpm run test` pass"
- S8 (#109): "Add `src/contexts/notes/api/graphql/`, with the same functions as `note.rest.ts` and `note.trpc.ts`: `findNotes` and `createNote`. The documents go in its `queries/`, `mutations/` and `fragments/` folders, as the lint rules ask."
- S9 (#109): "Add GraphQL to `src/core/testing/fake-note-clients.ts`, so the specs and the stories of `notes` pass with any of the three."
- S10 (#109): "Document in `apps/web/README.md` when GraphQL is better, how to choose it and how to remove it."
- S11 (#109): "Update and delete are part of #119." Out of scope.
- S12 (user, L2): the types are generated from the schema: the api writes a `schema.graphql` that is in the repository, the web app generates its types from it, and CI fails when they are out of date.

## Design

- The client is `createHttpClient` of react-kit, in a file of its own (`graphql-client.ts`), so that removing REST does not touch it.
- `pnpm run graphql` writes both files, as `pnpm run openapi` does for REST.
- The schema is built without starting the app, so it needs no database.

## Tasks

- [x] T1 (S12): the api writes `schema.graphql`, with a test that it is the schema that it serves, and its README. Route: worker. Commit: 29f7e39.
- [x] T2 (S2, S3, S5, S8, S9, S12): the client, the generated types, the functions of the notes and the fake. Route: worker. Commit: 73dab57.
- [x] T3 (S10, S12): CI and READMEs. Route: inline. Commit: 73dab57, and 29f7e39 for the api.
- [x] T4 (S1, S2, S4, S6, S7): checks in a browser, of the build and of each removal. Route: inline.

## Log

- L1 (user, verbatim): "Tenemos que hacer esta issue https://github.com/JSisques/scaffold/issues/109"
- L2 (user): asked where the types come from, chose "Generados desde el esquema (recomendado)".
- L3 (decision): the documents are `String(/* GraphQL */ `...`)`. The lint does not accept a template literal alone, and the generator does not find it in `String.raw`.
- L4 (evidence, S6, S4): in a copy for each of the six combinations of clients, with the steps of the README, `check-types`, `lint`, `test` and `build` of the web app pass. The build has only the client that the hooks import.
- L5 (evidence, S1, S2, S5): with the hooks on GraphQL, the 7 tests in a browser pass, also the one of the error in its field, and a temporary one that filters, sorts and changes page, where every call of the notes goes to `/api/graphql`.
- L6 (evidence, S12): renaming a field of `schema.graphql` makes `pnpm run graphql` fail: `Cannot query field "content" on type "Note"`.
- L7 (decision): `ignoreNoDocuments`, because without it `pnpm run graphql`, and so CI, failed after removing the example.
- L8 (evidence, S7): `check`, `test`, the e2e of the api (306) and the ones in a browser (7) pass. The native review was approved; its advisories about the READMEs are corrected.
