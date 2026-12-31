# Feature: context generator

Issue: [#75](https://github.com/JSisques/scaffold/issues/75). Branch: `feat/context-generator` (from `origin/main` eb84d5e).
`pnpm gen:context` asks a few questions, or takes them as arguments, and creates a bounded context in the api and, if asked, in the web app. Tests: `node --test` in the package, and `check`, `test` and the e2e of what it generates. Delivery: feature branch chain.

## Specs

- S1 (#75): "The name of the context, and the name of the entity in singular and plural." "The fields: name, type, whether it is optional, and its limits." "The operations: create, search, update and delete." "The transports: REST, GraphQL, MCP and tRPC."
- S2 (#75): "Whether to create the context in the web app too, and which client its hooks use, REST, tRPC or GraphQL. It only offers the ones chosen as transports, and without any of them it does not offer the web app."
- S3 (#75): "Creates the files of the context with their specs and e2e tests, following `notes`." and imports its module.
- S4 (#75): "If the web app is chosen, creates its context in `apps/web/src/contexts/<name>/`: the functions of `api/`, the hooks, the components, the screen and the texts in English and Spanish, with their specs and stories. The form and the table come from the fields." "Adds the route of the screen in `app.tsx` and joins the texts in `src/i18n.ts`."
- S5 (#75): "Formats the result and prints the next steps, such as creating the migration. It does not create it, because it has to be read first."
- S6 (#75): "A generated context passes `pnpm run check` and `pnpm run test` with no change by hand and no rule disabled"
- S7 (#75): "After creating and applying its migration, its e2e tests pass"
- S8 (#75): "Only the chosen operations and transports are generated, and nothing refers to the others"
- S9 (#75): "A context generated with the web app works in the browser against the api with any of the three clients, with its route and its texts in both languages, and no change by hand"
- S10 (#75): "Without the web app, no file of `apps/web` changes"
- S11 (#75): "An invalid name, or a context that already exists, is rejected before any file changes"
- S12 (#75): "The same answers can be passed as arguments, without prompts"
- S13 (#75): "CI generates a context with everything, web app included, and another with the minimum, and runs their checks, so the templates cannot get old"
- S14 (#75): "It works after removing the `notes` example, from the api and from the web app"
- S15 (#75): "\"Add a context\" in `apps/api/README.md` and `apps/web/README.md` starts from the command"
- S16 (#75): "The setup script (#29) must keep the generator working when it removes a transport, a web client or the web app."
- Out of scope (#75): adding to a context that exists; relations and more than one entity; contexts of the worker; web screens beyond the list with its dialogs.

## Design

Assumptions of ours are marked (A).

- **Not `turbo gen`.** `--args` is positional, a prompt with `when` cannot be bypassed, there is no list of variable length, and it downloads `@turbo/gen` with `dlx`. A root `turbo/` folder has no lint, types or tests. So: a workspace package, `packages/context-generator` (`@repo/context-generator`), in TypeScript that Node runs directly (`node packages/context-generator/src/main.ts`), with `lint`, `check-types` and `test` as the other packages. Root script: `gen:context`. Prompts: `@inquirer/prompts`, exact version; arguments: `parseArgs` of `node:util`.
- **Arguments:** `--context invoices --entity invoice --plural invoices --field title:string:min=1:max=120 --field dueAt:date:optional --operations create,search,update,delete --transports rest,graphql,mcp,trpc --web rest`. `--field` repeats. No `?` in the grammar: zsh expands it. Any argument given skips its prompt; with every required one there is no prompt; without a TTY a missing one is an error. `--help`.
- **Fields:** at least one. Types: `string` (`min`, `max`), `integer` and `number` (`min`, `max`), `boolean`, `date` (a point in time, ISO 8601). No `max` in a string is a `text` column. (A)
- **Optional field:** `null` in the entity, the aggregate, the primitives, the view model and every answer. On create it can be left out or `null`. On update, left out does not change it and `null` clears it; `null` in a field that is not optional is a 400. (A)
- **Operations:** at least one. **Transports:** none or more. The web app needs `search`, because its only screen is the list. (A)
- **Not generated:** gRPC, integration event, seed, and the tRPC subscription `created`. (A)
- **Coupling:** `AssertXExistsService`, `XNotFoundException` and its 404 only with update or delete. View model, read repository, filter fields, page DTOs and the `read` permission only with search. `write` only with a command. Mapper methods, DTOs, events, methods of the aggregate and specs follow their operation.
- **Names:** kebab-case, checked before anything is written: format, reserved words, singular equal to plural, duplicated fields, fields that clash (`id`, `createdAt`, `version`, `<entity>Id`, members of the base classes), limits that make no sense (min > max, default over a limit), a context folder that exists in the api or the web app, an entity or a route that another context of the api or the worker already has.
- **Only what the repository still has is offered:** a transport or a web client that was removed, or no web app, is not offered and is rejected as an argument.
- **Edits of existing files:** `contexts.module.ts`, `app-router.constants.ts` (tRPC), the scopes of `apps/api/docker-compose.yml`, `apps/api/test/fake-provider.ts` and `infra/kubernetes/overlays/local/provider.yaml`, and in the web app `app.tsx`, `i18n.ts` and the not found text of `shared/i18n/`. They work with empty lists, and a file that is missing because its part was removed is skipped. Every edit is computed before the first write; one that does not find its place aborts with nothing written.
- **Templates** are TypeScript functions. Imports are not written by hand: a table of symbols gives the module of each one, and a file imports only what its text uses, so an operation or a type that is left out leaves no unused import.
- **After writing:** prettier, then the generated documents (`openapi`, `graphql`) of the chosen transports. The generated files of the web app that come from them, such as `api.types.ts`, are written too, because CI fails when they are out of date: the only files of `apps/web` that a context without web changes.
- **Next steps printed:** create, read and apply the migration, recreate the local provider for the new permissions, add the permissions to the real one, start.

## Tasks

- [x] T1 (S1, S2, S5, S11, S12, S14, S16): the package: answers, prompts, checks, edits, writing. Route: worker (context backstop). Commit: parts 1 and 5.
- [x] T2 (S3, S6, S7, S8): templates of the api, with specs and e2e. Route: worker, with T1. Commit: parts 2 and 3.
- [x] T3 (S4, S6, S8, S9, S10): templates of the web app, and its test in a browser. Route: worker. Commit: part 4.
- [x] T4 (S13): CI job. Route: inline. Commit: part 5.
- [x] T5 (S14, S16): checks after removing `notes`, a transport and a client. Route: inline. Commit: part 1 (`trpc-client.spec.ts`).
- [x] T6 (S15): READMEs and `AGENTS.md`. Route: inline. Commit: part 5.

## Log

- L1 (user, verbatim): "Tenemos que hacer esta https://github.com/JSisques/scaffold/issues/75 hay que meter tanto para el front como para el back"
- L2 (evidence): #119, #78 and #64 are closed; #29 is open. The issue says `app.module.ts`, but modules are registered in `contexts.module.ts`.
- L3 (evidence, T1, T2): in copies of the repository, `check` and the unit tests pass with the full context (`billing` / `invoice-line`, every operation and transport, six types of field) and with seven partial ones. Their e2e pass too, except `notes-mcp`, which listed every tool of the app: it now accepts the ones of other contexts.
- L4 (evidence, S14): after removing `notes` with the READMEs, and with nothing generated, `check-types` of the web app already fails: `trpc-client.spec.ts` uses `trpcClient.notes`. To fix in T5.
- L5 (decision): `node --test src/` of `nest-scripts` fails on Node 22, also in `main`; the repository asks for Node 24.
- L6 (evidence, T3, S9): with each of the three clients, `check`, the unit tests and the tests in a browser pass, the existing ones included. Without `--web`, `apps/web` only changes `api.types.ts`.
- L7 (evidence, T4, S6, S7, S13): both cases of the CI job, run in a copy with the arguments of `ci.yml`. The first run found that the minimum needs `pnpm run build` before its migration, and that the generated search test reloaded before the search was in the URL. After that everything passes: 375 and 1000 e2e tests of the api, and 62 in a browser (31, twice).
- L8 (evidence, T5, S14, S16): in copies, with `notes` removed (each client), without tRPC and its client, and without the web app, `check` and `test` pass after generating, and what was removed is refused with nothing written. `trpc-client.spec.ts` no longer needs the router of the notes.
- L9 (deviation, S10): without the web app, `api.types.ts` is still written when REST is chosen, because CI compares it with the OpenAPI document.
- L10 (user): chose a chain of pull requests on a feature branch, and a native review of each part. The branch was split again before publishing it, with the same code: 1 answers, edits and imports; 2 layers of the api; 3 transports and e2e of the api; 4 web app; 5 command, CI and documentation.
- L11 (evidence, S6): a context was generated for each of 65 usual names of an entity, with each client of the web app. The ones that did not compile (`event`, `record`, `build`, `repository`, `user`, `client`, `page`, `row`...) now do, and the ones that cannot are refused.
- L12 (review): part 1 approved, with one correction (a repeated argument). Part 2 had one correction too, which its review did not take as complete, because the check of the other finding is in part 1. A new review of it was started, and its model did not answer twice.
