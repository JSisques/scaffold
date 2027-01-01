<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# Working in this repository

Read the README of the app before you change it: it has the conventions, the
commands and the steps. This file only says where to look and what is easy to
get wrong.

## Where a change goes

| Path                         | What it is                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `apps/api`                   | NestJS API, DDD and CQRS ([README](apps/api/README.md))                          |
| `apps/web`                   | React single page application ([README](apps/web/README.md))                     |
| `apps/worker`                | NestJS worker, scheduled tasks and jobs ([README](apps/worker/README.md))        |
| `apps/e2e`                   | Tests of the web app and the API in a browser ([README](apps/e2e/README.md))     |
| `packages/context-generator` | Creates contexts and workers ([README](packages/context-generator/README.md))    |
| `packages/contracts`         | The jobs that the API asks the worker for, and the `.proto` files of the API     |
| `packages/eslint-config`     | The lint rules that the apps extend                                              |
| `packages/nest-scripts`      | The `dev` command of the NestJS apps ([README](packages/nest-scripts/README.md)) |
| `packages/typescript-config` | The `tsconfig.json` files that the apps extend                                   |
| `infra`                      | Deployment, one folder for each target ([README](infra/README.md))               |

The apps are split by business context, in `src/contexts/<name>/`. `src/core/` is
the technical setup of the app, and never has business rules.

In the API and the worker, each layer of a context has one job:

| Layer             | A change goes here when it is                     | It may import           |
| ----------------- | ------------------------------------------------- | ----------------------- |
| `domain/`         | A business rule, or a port that the rules need    | Nothing of other layers |
| `application/`    | A use case: a command or a query, and its handler | `domain`                |
| `infrastructure/` | How a port is implemented: entities, repositories | `domain`, `application` |
| `transport/`      | How a use case is called: input, output, protocol | `domain`, `application` |

A use case starts in `domain` and `application`, and is then registered in the
module of its context. Add it to a transport only when the task asks for it, and
to all of them only when it asks for all.

The base classes come from the `@jsisques/*` packages. Before you write a helper,
read what they export in `node_modules/@jsisques/` of the app.

## Check a change

From the root of the repository:

```sh
pnpm run check   # types, lint and build of everything; it does NOT run the tests
pnpm run test    # unit tests of everything, with no database
```

For a single app, with its dependencies built first:

```sh
pnpm exec turbo run check-types lint build test --filter=@repo/api
```

For a single spec, with a path from the folder of the app, after a `pnpm run build`:

```sh
pnpm --filter @repo/api exec vitest run --project unit src/path/to/file.spec.ts
pnpm --filter @repo/web exec vitest run src/path/to/file.spec.ts
```

The end-to-end tests of the API need Docker. Run them when you change a
transport, the persistence or `src/core/`. The ones of the worker need the same.
They do not read the `.env` files:

```sh
export DATABASE_URL=postgres://scaffold:scaffold@localhost:5432/scaffold
export REDIS_URL=redis://localhost:6379
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL
docker compose -f apps/worker/docker-compose.yml up -d --wait  # Redis
pnpm run build  # the jobs of the API need the contract and the worker
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/worker db:migrate
pnpm --filter @repo/api test:e2e
pnpm --filter @repo/worker test:e2e
```

The tests in a browser need Docker too, and start what they need. Run them when you
change the web app, or what it uses of the API:

```sh
pnpm --filter @repo/e2e test:e2e
```

When you change the backups of `infra/compose`, run their test, which only needs
Docker and takes about five minutes:

```sh
.github/scripts/check-backups.sh
```

When you change `infra/kubernetes`, run its test, which needs Docker and
[kind](https://kind.sigs.k8s.io) and creates a cluster of its own:

```sh
.github/scripts/check-kubernetes.sh
```

A change is done when `check` and `test` pass, and the end-to-end tests too when
they apply. CI runs all of them.

## Usual tasks

- **Add a context:** run `pnpm gen:context` with its answers as
  [arguments](packages/context-generator/README.md#arguments), and then the steps
  that it prints. It covers [the API](apps/api/README.md#add-a-context) and
  [the web app](apps/web/README.md#add-a-context).
- **Change what every context has** (a layer, a transport, the web components):
  change `notes` and the
  [templates of the generator](packages/context-generator/README.md) in the same
  change.
- **Change an entity:** [create its migration](apps/api/README.md#migrations) in
  the same change.
- **Add a scheduled task or a job:** in
  [the worker](apps/worker/README.md#add-a-scheduled-task).
- **Add another worker:** only for
  [a task that needs its own](apps/worker/README.md#add-a-context-or-a-worker), with
  `pnpm gen:worker --name <name>`. It copies the base of `apps/worker`, so a file
  that you add there can need a change in `packages/context-generator/src/worker/`.
- **Remove a transport:** [the files and lines of each one](apps/api/README.md#remove-a-transport).
- **Change a `.proto` file:** [write its types again](apps/api/README.md#grpc)
  in the same change.
- **Change a REST endpoint:** [write the OpenAPI document again](apps/api/README.md#openapi-document)
  in the same change.
- **Change the GraphQL schema, or a document of the web app:**
  [write the schema and the types again](apps/api/README.md#graphql-schema) in the
  same change.
- **Add an environment variable to the API:** read it in `src/core/config/`, and
  add it to `passThroughEnv` in `apps/api/turbo.json`, or `pnpm dev` does not
  pass it. Add it also to the table of the README and, if a deployment sets it,
  to `infra/compose/compose.yml` and to the
  [manifests](infra/kubernetes/README.md#deploy-to-a-real-cluster).

## Rules

- **Fix what the lint reports, do not silence it.** No `eslint-disable`, no rule
  turned off or lowered to a warning, and no `@ts-ignore`. If a rule seems wrong
  for the case, stop and ask.
- **The API and the worker share a database**, and each one owns its tables and its
  migrations. Neither writes the tables of the other.
- **Never edit or delete a migration that was already applied**, and count the
  ones in `main` as applied. Fix it with a new one. Do not edit the schema
  snapshot by hand.
- **Keep the versions that the repository uses.** The apps pin exact versions, so
  add a dependency with `pnpm add --save-exact`, and with the same version if
  another package already has it. Do not upgrade one as part of another change.
- **Do not skip the git hooks** with `--no-verify`. Commits follow
  [Conventional Commits](https://www.conventionalcommits.org), and the type
  decides the next release: `feat` and `fix` are for what a user notices, and `!`
  for what breaks them.
- **Update the README in the same change** when a command, a variable, an
  endpoint or a step is different.
