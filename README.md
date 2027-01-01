# scaffold

<!-- setup:if template -->

A [Turborepo](https://turborepo.dev/) monorepo scaffold with [pnpm](https://pnpm.io/) workspaces, ready to start a new TypeScript project. Add your apps under `apps/` and shared libraries under `packages/`.

## Start a project

Create a repository from this template, and then, in it:

```sh
pnpm install
pnpm run setup
```

It asks for a name and for what the project needs, and removes the rest. See [the README of the setup](packages/setup/README.md).

<!-- setup:end -->

## What's inside

### Packages

- `@repo/context-generator`: the commands that create <!-- setup:if api -->a bounded context in the API<!-- setup:end --><!-- setup:if web --> and in the web app<!-- setup:end --><!-- setup:if api&worker -->, and <!-- setup:end --><!-- setup:if worker -->another worker<!-- setup:end -->; see [its README](packages/context-generator/README.md)
- `@repo/contracts`: <!-- setup:if jobs -->what the API and the worker share about the jobs that one asks the other for<!-- setup:end --><!-- setup:if jobs&grpc -->, and <!-- setup:end --><!-- setup:if grpc -->the `.proto` files of the gRPC service of the API with their types<!-- setup:end --> <!-- setup:if contracts -->
- `@repo/eslint-config`: shared ESLint configurations (`base`, `next-js`, `nest` for DDD NestJS apps and `react` for React apps organised by contexts)
- `@repo/nest-scripts`: the commands to develop and check the build of the NestJS apps, instead of the Nest CLI; see [its README](packages/nest-scripts/README.md)
- `@repo/setup`: `pnpm run setup`, which removes what the project does not need; see [its README](packages/setup/README.md) <!-- setup:if setup -->
- `@repo/typescript-config`: shared `tsconfig.json`s

### Apps

- `@repo/api`: a [NestJS](https://nestjs.com/) DDD/CQRS API app with PostgreSQL<!-- setup:if events --> and integration events over Redis<!-- setup:end -->, over <!-- setup:if rest -->REST, <!-- setup:end --><!-- setup:if graphql -->GraphQL, <!-- setup:end --><!-- setup:if mcp -->MCP, <!-- setup:end --><!-- setup:if trpc -->tRPC, <!-- setup:end --><!-- setup:if grpc -->gRPC, <!-- setup:end -->with the access tokens of an OpenID Connect provider; see [its README](apps/api/README.md) <!-- setup:if api -->
- `@repo/worker`: a [NestJS](https://nestjs.com/) app for scheduled tasks and background jobs, with [BullMQ](https://docs.bullmq.io/) on Redis and a DDD/CQRS base<!-- setup:if api --> like the one of the API<!-- setup:end -->; see [its README](apps/worker/README.md) <!-- setup:if worker -->
- `@repo/web`: a [React](https://react.dev/) single page application with Tailwind CSS 4<!-- setup:if notes -->, with an example screen for the notes of the API<!-- setup:end -->, that calls the API over <!-- setup:if web-rest -->REST<!-- setup:end --><!-- setup:if template -->, <!-- setup:end --><!-- setup:if web-trpc -->tRPC<!-- setup:end --><!-- setup:if template --> or <!-- setup:end --><!-- setup:if web-graphql -->GraphQL<!-- setup:end -->, and sign in with the provider; see [its README](apps/web/README.md) <!-- setup:if web -->
- `@repo/e2e`: [Playwright](https://playwright.dev/) tests of the web app and the API together, in a browser; see [its README](apps/e2e/README.md) <!-- setup:if web -->

### Infrastructure

- `infra/`: deployment files, one folder per target. Ready to use: Docker Compose on your own server<!-- setup:if kubernetes --> and Kubernetes<!-- setup:end -->. AWS is a placeholder. See [its README](infra/README.md)

### Tooling

- [TypeScript](https://www.typescriptlang.org/) for static type checking
- [ESLint](https://eslint.org/) for linting
- [Prettier](https://prettier.io) for formatting
- [Husky](https://typicode.github.io/husky/) + [lint-staged](https://github.com/lint-staged/lint-staged) for git hooks
- [commitlint](https://commitlint.js.org/) for conventional commit messages
- [release-please](https://github.com/googleapis/release-please) for automated releases
- GitHub issue forms (bug report, feature request) with a required, testable acceptance-criteria section

## Requirements

- Node.js >= 24
- pnpm (declared via `packageManager`)

## Usage

```sh
pnpm install

pnpm run setup     # remove what the project does not need # setup:if setup
pnpm dev           # run dev tasks; see the READMEs of the apps for the services that they need
pnpm build         # build all packages/apps
pnpm lint          # lint
pnpm check-types   # type-check
pnpm test          # unit tests
pnpm proto         # write the types of the .proto files again # setup:if grpc
pnpm gen:context   # create a bounded context # setup:if api
pnpm gen:worker    # create another worker app # setup:if worker
```

Run a task for a single package with a [Turbo filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

```sh
turbo build --filter=@repo/<app>
```

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please): merging conventional commits into `main` opens or updates a release PR.

Each release also publishes the Docker images of the apps, and the one that makes the backups, in the GitHub Container Registry, for `linux/amd64` and `linux/arm64`, with the version and the commit as tags. Their names come from the repository, such as `ghcr.io/<owner>/<repository>-<app>`. If it fails, run the `Publish images` workflow of that release again. To deploy the images, see [Docker Compose](infra/compose/README.md)<!-- setup:if kubernetes --> or [Kubernetes](infra/kubernetes/README.md)<!-- setup:end -->.
