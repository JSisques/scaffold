# scaffold

A [Turborepo](https://turborepo.dev/) monorepo scaffold with [pnpm](https://pnpm.io/) workspaces, ready to start a new TypeScript project. Add your apps under `apps/` and shared libraries under `packages/`.

## What's inside

### Packages

- `@repo/context-generator`: the commands that create a bounded context in the API and in the web app, and another worker; see [its README](packages/context-generator/README.md)
- `@repo/contracts`: what the API and the worker share about the jobs that one asks the other for, and the `.proto` files of the gRPC service of the API with their types
- `@repo/eslint-config`: shared ESLint configurations (`base`, `next-js`, `nest` for DDD NestJS apps and `react` for React apps organised by contexts)
- `@repo/nest-scripts`: the commands to develop and check the build of the NestJS apps, instead of the Nest CLI; see [its README](packages/nest-scripts/README.md)
- `@repo/typescript-config`: shared `tsconfig.json`s

### Apps

- `@repo/api`: a [NestJS](https://nestjs.com/) DDD/CQRS API app with PostgreSQL and integration events over Redis, served over REST, GraphQL, MCP, tRPC and gRPC, with the access tokens of an OpenID Connect provider; see [its README](apps/api/README.md)
- `@repo/worker`: a [NestJS](https://nestjs.com/) app for scheduled tasks and background jobs, with [BullMQ](https://docs.bullmq.io/) on Redis and the same DDD/CQRS base as the API; see [its README](apps/worker/README.md)
- `@repo/web`: a [React](https://react.dev/) single page application with Tailwind CSS 4, with an example screen for the notes of the API, over REST, tRPC or GraphQL, and sign in with the provider; see [its README](apps/web/README.md)
- `@repo/e2e`: [Playwright](https://playwright.dev/) tests of the web app and the API together, in a browser; see [its README](apps/e2e/README.md)

### Infrastructure

- `infra/`: deployment files, one folder per target. Docker Compose on your own server and Kubernetes work today; AWS is a placeholder. See [its README](infra/README.md)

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

pnpm dev           # run dev tasks; the API and the worker need their services, see their READMEs
pnpm build         # build all packages/apps
pnpm lint          # lint
pnpm check-types   # type-check
pnpm test          # unit tests
pnpm proto         # write the types of the .proto files again
pnpm gen:context   # create a context in the API and, if you want, in the web app
pnpm gen:worker    # create another worker app
```

Run a task for a single package with a [Turbo filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

```sh
turbo build --filter=@repo/web
```

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please): merging conventional commits into `main` opens or updates a release PR.

Each release also publishes the Docker images of the apps, and the one that makes the backups, in the GitHub Container Registry, for `linux/amd64` and `linux/arm64`, with the version and the commit as tags. Their names come from the repository, such as `ghcr.io/<owner>/<repository>-api`. If it fails, run the `Publish images` workflow of that release again. To deploy the images, see [Docker Compose](infra/compose/README.md) or [Kubernetes](infra/kubernetes/README.md).
