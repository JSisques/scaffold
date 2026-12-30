# Feature: gRPC in the api

Issue: [#100](https://github.com/JSisques/scaffold/issues/100). Worktree: `../scaffold-grpc`. Branch: `feat/api-grpc`, from `origin/main` 9e078de.
The issue is the complete specification.

## Specs

Acceptance criteria of #100, verbatim:

- S1: "Creating and finding notes give the same result as REST, and the errors have the codes of the table of ddd-kit"
- S2: "The types of TypeScript come from the `.proto`: nobody writes them by hand, and CI fails if they are out of date"
- S3: "The build and the Docker image have the `.proto` files, checked by starting the image"
- S4: "The health service answers, and says `NOT_SERVING` when the database is down"
- S5: "With the reflection on, `grpcurl` lists and calls the service. Without it, it does not"
- S6: "A port that is not valid, or the same as `PORT`, stops the app at startup with a clear message"
- S7: "The stream gets a note created with any transport, and closes when the client leaves. The README says that it only gets those of its own replica"
- S8: "On SIGTERM, the calls in progress finish"
- S9: "Anyone can call it until #37, and that is written in the README. The port is not public in `infra/compose`"
- S10: "The limit of #81, the metrics of #83 and the traces of #91 cover it, if they are already done" (the three are done)
- S11: "Removing its lines, its folder, its `.proto` and its dependencies leaves an api that passes its checks, which #29 needs"
- S12: "`pnpm run check`, the unit tests and the e2e tests pass"

Proposed solution of #100, verbatim:

- S13: "Update the kits and add `@nestjs/microservices`, `@grpc/grpc-js`, `@grpc/proto-loader`, `@grpc/reflection` and `grpc-health-check`."
- S14: "Write `packages/contracts/proto/notes/v1/notes.proto`, in the `@repo/contracts` that #65 proposes, with the package `notes.v1`: create a note, find by criteria, and a server stream with each note when it is created."
- S15: "Connect gRPC in `main.ts`, on by default, in the same process as HTTP and on its own port."
- S16: "Add `GRPC_PORT`, checked at startup as `PORT`, and the option of the reflection, off by default."
- S17: "Add `src/contexts/notes/transport/grpc/`, with its own group of lines in `notes.module.ts`."
- S18: "Test it end to end with a real client."
- S19: "Publish the port in the Compose files, only where another service needs it, and document it in the READMEs."
- S20: "What generates the types: `ts-proto`, which has an output for NestJS, or another one. It has to work with `@grpc/proto-loader`, above all for dates, 64-bit numbers and empty fields."

## Design

Sources: the section `/grpc` of `apps/api/node_modules/@jsisques/nestjs-kit/README.md` (and "gRPC calls" in its traces), and tRPC, which is the model to follow: `src/contexts/notes/transport/trpc/`, `test/notes-trpc*.e2e-spec.ts`. Node 26: `eval "$(fnm env)"; fnm use 26`.

**Kits.** nestjs-kit 0.4.0, ddd-kit 0.8.0 and eslint-config 3.3.0, the installed ones, already have gRPC: do not upgrade them. Exact versions: `@nestjs/microservices` 12.7.6 (the one of the other NestJS packages; add it to `minimumReleaseAgeExclude`, as them, if pnpm asks), `@grpc/grpc-js` 1.14.7, `@grpc/proto-loader` 0.8.1, `@grpc/reflection` 1.0.4, `grpc-health-check` 2.1.0, `@opentelemetry/instrumentation` and `@opentelemetry/instrumentation-grpc` 0.303.0.

**Types (S2, S20).** `proto-loader-gen-types`, the generator that `@grpc/proto-loader` brings, and not `ts-proto`: it needs no `protoc` and no other dependency, and its types describe what that loader gives at runtime when both get the same options. The files are generated in `packages/contracts/src/` and committed; a `proto` script writes them after it deletes the old ones, prettier ignores them, and a step of CI runs it and fails on `git diff` or on new files. Root script and turbo task as `openapi`.

**Contract (S14).** `packages/contracts/proto/notes/v1/notes.proto`, and one `src/notes/notes-grpc.contract.ts` (or the name that the lint and the folder ask) that exports the package, the absolute path of the `.proto` (from `import.meta`) and the loader options, so that the server, the tests and any client use the same. The options of the generator must be the same. Add `proto` to `files`.

- Service `NotesService` with `CreateNote`, `FindNotesByCriteria` and `WatchCreatedNotes` (stream of `Note`). Each has its own request and response messages.
- Dates are `google.protobuf.Timestamp`, which keeps milliseconds. Numbers are `int32`: no 64-bit number of ours.
- `defaults: true`: in proto3 an empty text is not sent, so a missing text is an empty one. Pagination uses `optional int32`, so `page: 0` is refused as in REST and a missing one takes the default.
- The operator and the direction are enums with an `UNSPECIFIED` zero, whose names map to `FILTER_OPERATOR` and `SORT_DIRECTION` of ddd-kit; anything else is `INVALID_ARGUMENT`. The value of a filter is `repeated string values`: a list for `in`, exactly one for the others. More or none is `INVALID_ARGUMENT`.
- The criteria go through `toCriteria`, with the same `fields`, `defaultPageSize` and `maxPageSize` as tRPC.

**Server (S15-S17).**

- `src/core/grpc/configure-grpc.ts`: `connectGrpc` with the config; `main.ts` calls it after `configureApp`, and `startAllMicroservices()` before `listen`. The e2e tests share it. Url `0.0.0.0:<port>`.
- `gracePeriod: 5_000`: a stream never ends by itself and holds the stop until the limit, and Docker kills at 10 seconds. `app.close()` drains before any hook, so nothing of ours can end it sooner.
- `resolvePort` also serves `GRPC_PORT` (50051 by default). `GRPC_REFLECTION`: `true` or `false`, anything else fails at startup. Both in `src/core/config/`, `apps/api/turbo.json`, the lint allow list if it asks, the README and `infra/compose`.
- `transport/grpc/controllers/note-grpc/note-grpc.controller.ts`, `mappers/`, `dtos/` as the lint asks (`dist/ddd/structure/transport.js` of eslint-config). There is no `schemas/` folder in gRPC. Response DTOs come from the generated types: do not write them by hand twice.
- `CqrsModule` finds `@EventHandler` only in providers, and a controller is not one: the controller takes `EVENT_BUS` and subscribes to `NoteCreatedEvent` in `onModuleInit`. The stream is an rxjs `Subject`; NestJS unsubscribes when the client leaves.

**Traces (S10).** `GrpcInstrumentation` needs the loader hook of `@opentelemetry/instrumentation`. Register it only with an endpoint, and only for `@grpc/grpc-js` if the hook lets it. Check that a call gives one trace with its command under it, that the logs have its id, and that no span has the metadata or the data of the note.

**Tests (S18).** New files of their own, so that removing gRPC deletes them: `test/notes-grpc.e2e-spec.ts` (create, find, errors with their `ErrorInfo`, stream, health, reflection, SIGTERM in the built process), `test/notes-grpc-rest.e2e-spec.ts` (compared with REST) and a helper that starts the app on a free port with the real client. The limit, the metrics and the traces: a case under `// gRPC` in the specs that exist. `startProcess` of `test/traced-process.ts` needs a free `GRPC_PORT`, or parallel specs collide.

**Docs (S7, S9, S11, S19).** README of the api (open transports, variables, endpoints, section "gRPC" with `grpcurl`, limits, metrics, traces, structure, "Add a context", "Remove a transport", "Remove the jobs", which now keeps `packages/contracts` for gRPC), the root README, `AGENTS.md`, `infra/compose/README.md`. In `infra/compose` the port is only on the internal network, with a comment: nothing calls it yet. The Dockerfile exposes it.

**Authentication (S9, since #37 is done in `main`).** gRPC is closed like the other four transports, and nothing says any more that anyone can call it:

- Each method asks for the bearer token of its metadata, and for the same permission as its operation in REST and tRPC (`@RequirePermissions` with the constants of the context). No token ends in `UNAUTHENTICATED`, a missing permission in `PERMISSION_DENIED`, and a provider that does not answer in `UNAVAILABLE`.
- `WatchCreatedNotes` ends when the token expires, as the subscription of tRPC does.
- Health and reflection need no token: that is of the kit, and the README says it. The port stays unpublished in `infra/compose`.
- "Protect a new endpoint", "Permissions", the table of answers and the rest of the READMEs name gRPC next to the others. The `grpcurl` examples send the token.

## Tasks

- [x] T1 (S1-S20): serve gRPC in the api. Route: worker (context backstop).
- [x] T3 (S1-S20 and "Authentication"): integrate `main` (#138, #139) and protect gRPC. Route: worker (context backstop).
- [x] T2 (S3, S5, S11): check the image, `grpcurl` and a copy without gRPC. Route: parent.

## Log

- L1 (user, verbatim): "En su propio worktree hay que hacer esta https://github.com/JSisques/scaffold/issues/100"
- L2 (evidence): the four issues that blocked it are closed and released, and so are #98, #81, #83 and #91.
- L3 (deviation, T1): no `dtos/` in gRPC, because the generated types are the responses.
- L4 (deviation, T2): the dates are texts in ISO 8601, as in REST, and not `google.protobuf.Timestamp`. With it, `grpcurl` failed over the reflection: `@grpc/reflection` 1.0.4 leaves out the imports of a file (`cannot resolve type: "*.google.protobuf.Timestamp" not found`). The e2e test only listed the services, so it did not see it.
- L5 (evidence): while this was done, `main` got nestjs-kit 0.4.1 (#138) and the authentication of #37 (#139), so S9 changes: see "Authentication" in the design.
- L6 (evidence, T3): `@RequirePermissions` alone refused every call, because only an HTTP middleware opened the `RequestGrants` of a request. An interceptor in `core/grpc/configure-grpc.ts` opens them for each call. It covers the calls with one request; a method with a stream of requests would be refused, not left open.
- L7 (evidence, T2, on the new base): with the image, `grpcurl` lists the service, creates a note and finds it with a token, and gets `Unauthenticated` without one. A copy without gRPC, made with the steps of the README, passes `check`, the unit tests and the e2e tests; the first try found an import of `notes-metrics.e2e-spec.ts` outside of its `gRPC` lines.
- L8 (verification): the independent verifier found no leak of permissions between calls. Not fixed: with the traces on, Node.js 26 warns that `module.register()` is deprecated (DEP0205), and nothing limits the streams of each client, as `maxSubscriptions` does in tRPC.
- L9 (user, verbatim): "Haz rebase y si crea las issues". Rebased on #140, with nestjs-kit 0.6.0. From the review, the test of the startup waits for `close`, and another test sees the failure of L4. The limit of streams for each client goes in its own issues.
