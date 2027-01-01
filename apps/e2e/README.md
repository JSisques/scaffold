# @repo/e2e

Tests of the [web app](../web/README.md) and the [API](../api/README.md) together,
with [Playwright](https://playwright.dev/) in a real browser, PostgreSQL and the
[local provider](../api/README.md#local-provider). They
fail when both apps pass their own tests but do not understand each other: another
path, another field or an error that is not shown.

They only cover the main paths. The details belong to the tests of each app, which
are faster.

## Run them

With Docker running, from the root of the repository:

```sh
pnpm install
pnpm --filter @repo/e2e test:e2e
```

The command builds both apps, downloads Chromium the first time, starts the
PostgreSQL and the provider of
[`apps/api/docker-compose.yml`](../api/docker-compose.yml), applies the migrations
and runs the tests. Then it stops the apps, and leaves both containers running<!-- setup:if notes -->, with the notes that it created<!-- setup:end -->.

The variables of the API are in `playwright.config.ts`, and win over the ones of
its `.env`.

- **Stop `pnpm dev` first.** The tests run against the builds, on the ports 3000 and
  4173, and fail if something else uses them.
- **Redis is not needed.**<!-- setup:if events --> Without it, the messages of the API wait in the database.<!-- setup:end --> <!-- setup:if jobs|events -->
- **`Caddyfile` is not tested.** `vite preview` serves the web app, with
  [the same proxy as in development](../web/README.md#the-api-proxy).

To see the browser step by step, after a first run:

```sh
pnpm --filter @repo/e2e exec playwright test --ui
```

## When one fails

Its trace has each step, with the page and the requests. In local, the output says
the command that opens it. In CI, download `playwright-traces` from the summary of the
run, unzip it and open the `trace.zip` of the test:

```sh
pnpm --filter @repo/e2e exec playwright show-trace /absolute/path/to/trace.zip
```

## Add a test

Add it to `tests/<context>.spec.ts`<!-- setup:if notes -->, following `notes.spec.ts`<!-- setup:end -->:

- Sign in with `signIn` of `tests/session.ts`. Each test has its own session, so
  one that signs out does not break the others.<!-- setup:if notes --> The user `reader` can only read.<!-- setup:end -->
- Find the elements by role and text (`getByRole`, `getByText`), as a person does.
- Do not wait a fixed time: `await expect(...)` waits for what has to happen.
- Create the data that the test needs, with a random text in it, and filter by that
  text. The database keeps the data of other runs, and the tests run in parallel.

<!-- setup:if template -->

A new project runs `pnpm run setup` ([README](../../packages/setup/README.md)) for this.
The steps below are for a project that is already running.

## Remove the example

Delete `tests/notes.spec.ts`. The tests of sign in and out stay.

## Remove the tests

1. Delete `apps/e2e/`.
2. In `.github/workflows/ci.yml`, delete the last three steps of the job `check` and
   the last one of the job `generator`, which use it.
3. Delete its lines from the README of the root, `apps/web/README.md` and
   `AGENTS.md`, and `test-results` from `.gitignore`.
4. Run `pnpm install`.

<!-- setup:end -->
