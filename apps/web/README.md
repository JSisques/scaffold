# @repo/web

A [React](https://react.dev/) app for the `scaffold` monorepo: a
[Vite](https://vite.dev/) single page application with
[Tailwind CSS 4](https://tailwindcss.com/), on
[`@jsisques/react-kit`](https://github.com/JSisques/react-kit) and
[`@jsisques/ui-kit`](https://github.com/JSisques/ui-kit), organised by contexts
and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).

## Quick start

Start the API first, as [its README](../api/README.md#quick-start) says. Then,
from the repository root:

```sh
pnpm --filter @repo/web dev   # http://localhost:5173
```

Press "Sign in" and type any user in the page of the
[local provider](../api/README.md#local-provider).

## Commands

```sh
pnpm --filter @repo/web dev          # start the app in watch mode
pnpm --filter @repo/web build        # build to dist/
pnpm --filter @repo/web preview      # serve the built app
pnpm --filter @repo/web storybook    # the components, on http://localhost:6006
pnpm --filter @repo/web lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/web check-types  # TypeScript type-check
pnpm --filter @repo/web test         # unit tests, no API
```

The tests with the real API, in a browser, are in [`apps/e2e`](../e2e/README.md).

<!-- setup:if web-trpc -->

`check-types` and `lint` read the compiled types of the API. From the root,
`pnpm run check` builds them first. To run one of these two alone, build the API
before: `pnpm --filter "@repo/api..." build`.

<!-- setup:end -->

## The `/api` proxy

The browser calls `/api/...`, and Vite (`dev` and `preview`) sends it to
`http://localhost:3000` without the `/api` prefix, so the API needs no CORS.

In production, [the image](#container-image) does the same.

## Sign in and out

The app signs in through the
[session endpoints of the API](../api/README.md#session-endpoints), with
[`/session` of react-kit](https://github.com/JSisques/react-kit#session). It has
no setting of the provider: the API has them all.

- The access token is only in memory. The refresh token is in a cookie that
  JavaScript cannot read.
- "Sign in" sends the user to the provider, which sends them back to
  `/auth/callback`. They then return to the page where they were.
- A reload restores the session. After a 401, the app gets a new access token and
  repeats the call. If the API cannot give one, the app asks to sign in again.
- A 403 does not sign out: the screen says that the user has no permission.

`src/core/session/` has the session, which is in `useDependencies`. The specs
and the stories use `core/testing/fake-session.ts`. `SessionGate`, in the root
layout, shows the pages only to a user who signed in. It is not what protects the
data: the API is.

To [call the API](#call-the-api), use what `src/core/dependencies/` gives: it sends
the token. A client of your own needs `authorizationHeaders` and `session.refresh`
to do the same.

## Container image

`Dockerfile` builds the app and serves it with [Caddy](https://caddyserver.com),
on port 8080 and as a non-root user. The build context is the repository root:

```sh
docker build -f apps/web/Dockerfile -t scaffold-web .
```

To deploy it with the API, see [`infra/`](../../infra/README.md).
`Caddyfile` says what the server does:

- `/api` goes to `api:3000` without the prefix, with the address of the client in
  `X-Forwarded-For`. The one that the client writes is discarded.
- A path of the app<!-- setup:if notes -->, such as `/notes`,<!-- setup:end --> answers `index.html`. A path under
  `/assets/`, or with a dot in its last part, is a file: if it does not exist, the
  answer is 404. **So the last part of a route cannot have a dot.**
- The files of `/assets/` have a hash in their name and are cached for a year. The
  others, such as `index.html`, are always checked, so an update reaches the
  browser when it loads the page.
- Every answer has the security headers, except the ones of the API, which has
  [its own](../api/README.md#security-headers-and-cors).
- On SIGTERM it goes on answering for 5 seconds, and each answer has
  `Connection: close`: the client opens the next connection to another replica.
  Without it, a request sent on a connection that is being closed is lost. Then it
  gives the requests in progress 10 seconds to finish. It is more than the 10 seconds
  that Docker gives by default, so the [deployments](../../infra/README.md) give it 30.

There is no `Strict-Transport-Security`: whatever serves HTTPS has to add it.

### Allow another domain

The `Content-Security-Policy` only allows the domain of the app, and nothing
inline: no `<script>` or `<style>` with content, no `style="..."` in the HTML and
no `eval`. The `style` prop of React works. To allow another domain, add it to the
directive that needs it, in `Caddyfile`, and build the image again:

```diff
-connect-src 'self';
+connect-src 'self' https://login.example;
```

| Directive     | For                                    |
| ------------- | -------------------------------------- |
| `connect-src` | `fetch`, WebSocket and `EventSource`   |
| `img-src`     | Images; `data:` allows the inline ones |
| `font-src`    | Fonts                                  |
| `script-src`  | Scripts                                |
| `style-src`   | Style sheets                           |
| `frame-src`   | Pages in an `<iframe>`; add it         |

Vite does not send these headers in development, so check the console of the
browser with the image too.

### Serve it in another way

A static host or a CDN also works. It has to do what the list above says, and
set the headers of `Caddyfile`.

<!-- setup:if template -->

A new project runs `pnpm run setup` ([README](../../packages/setup/README.md)) for this.
The steps below are for a project that is already running.

### Remove it

Delete `Dockerfile`, `Dockerfile.dockerignore` and `Caddyfile`, and
take the web app out of [Compose](../../infra/compose/README.md#the-web-app) and of
[Kubernetes](../../infra/kubernetes/README.md#deploy-without-one-of-the-apps).

<!-- setup:end -->

## Call the API

The screens only see functions, types and errors (`ProblemDetailsError`), so they
do not know how the API is called.

<!-- setup:if template -->

The app can call the API in three ways. All have the same functions and types of the
same shape:

|                    | Functions                          | Client                                |
| ------------------ | ---------------------------------- | ------------------------------------- |
| REST (the default) | `api/rest/note/note.rest.ts`       | `core/dependencies/http-client.ts`    |
| tRPC               | `api/trpc/note/note.trpc.ts`       | `core/dependencies/trpc-client.ts`    |
| GraphQL            | `api/graphql/note/note.graphql.ts` | `core/dependencies/graphql-client.ts` |

To use another one, change the import in the four hooks of `notes`, and nothing
else:

```diff
-} from "@/contexts/notes/api/rest/note/note.rest";
+} from "@/contexts/notes/api/graphql/note/note.graphql";
```

The build only has the client that the hooks import.

- **REST** is better when others call the API too, or when the web app must not
  depend on the code of the API: another repository or another language.
- **tRPC** is better when the web app and the API live in this repository and
  change together. It also sends several calls in one request.
- **GraphQL** is better when each screen needs different fields, or data of
  several contexts in one request: the screen asks for the ones that it uses. Like
  REST, it does not depend on the code of the API.

<!-- setup:end -->

<!-- setup:if web-rest -->

With REST, the client is `core/dependencies/http-client.ts`. The types are in
`core/api/api.types.ts`, which is generated from the
[OpenAPI document](../api/README.md#openapi-document) of the API. After a change
there, run `pnpm run openapi` from the root: a field that is different then fails
`check-types` here. Do not edit that file.

<!-- setup:end -->

<!-- setup:if web-trpc -->

With tRPC, the client is `core/dependencies/trpc-client.ts`. The types come from the
router of the API (`AppRouter`), so a field that changes there fails `check-types`
here.

<!-- setup:end -->

<!-- setup:if notes -->

The specs and the stories of `notes` fake the API with
`core/testing/fake-note-clients.ts`<!-- setup:if template -->, which fakes the three clients, so they pass with any of them<!-- setup:end -->.

<!-- setup:end -->

<!-- setup:if web-graphql -->

### GraphQL documents

Each query, mutation and fragment is in a file of its own, in
`api/graphql/queries/`, `mutations/` and `fragments/`. Write it as
``String(/* GraphQL */ `...`)``<!-- setup:if notes -->, as the ones of the notes<!-- setup:end -->: the comment is how the
generator finds it, and the lint does not accept the text alone.

The types are in `core/api/graphql.types.ts`, which is generated from the
documents and the [schema of the API](../api/README.md#graphql-schema), as
`codegen.yml` says. After a change in either, run this from the root:

```sh
pnpm run graphql
```

It fails if a document asks for something that the schema does not have. Do not
edit the generated file.

The client is the `graphql` method of `createHttpClient`, with no cache of its own:
TanStack Query is the cache<!-- setup:if template -->, as with the others<!-- setup:end -->.

<!-- setup:end -->

<!-- setup:if template -->

After you remove one, take the context that uses it out of the `generator` job of
`.github/workflows/ci.yml`. The
[generator](../../packages/context-generator/README.md) stops offering it.

### Remove tRPC

1. If the hooks import `note.trpc`, change them to one that stays.
2. Delete `src/contexts/notes/api/trpc/` and
   `src/core/dependencies/trpc-client*.ts`.
3. In `src/core/dependencies/dependencies.ts`, remove the lines marked
   `setup:if web-trpc`, and the import that only they use.
4. In `src/core/testing/fake-note-clients.ts`, remove the lines marked
   `setup:if web-trpc` and what only they use.
5. Remove `@repo/api`, `@trpc/client` and `@trpc/server` from `package.json`,
   and run `pnpm install`.

### Remove GraphQL

1. If the hooks import `note.graphql`, change them to one that stays.
2. Delete `src/contexts/notes/api/graphql/`,
   `src/core/dependencies/graphql-client*.ts`, `src/core/api/graphql.types.ts` and
   `codegen.yml`.
3. In `src/core/dependencies/dependencies.ts`, remove the lines marked
   `setup:if web-graphql`, and the import of `IHttpClient` if REST is gone too.
4. In `src/core/testing/fake-note-clients.ts`, remove the lines marked
   `setup:if web-graphql` and what only they use.
5. Remove the `graphql` script, `graphql` and the `@graphql-codegen/*` packages
   from `package.json` and the `graphql` task from `turbo.json`, and run
   `pnpm install`.
6. Remove the path of the types from `.prettierignore` and from the step of
   `.github/workflows/ci.yml` that checks the schema.

### Remove REST

The [session](#sign-in-and-out) is REST only, so `src/core/api/api.types.ts` and
the `openapi` script stay.

1. If the hooks import `note.rest`, change them to one that stays.
2. Delete `src/contexts/notes/api/rest/` and
   `src/core/dependencies/http-client*.ts`.
3. In `src/core/dependencies/dependencies.ts`, remove the lines marked
   `setup:if web-rest`, and the import of `IHttpClient` if GraphQL is gone too.
4. In `src/core/testing/fake-note-clients.ts`, remove the lines marked
   `setup:if web-rest` and what only they use.
5. In `apps/e2e/tests/notes.spec.ts`, change the path that the test of the renewal
   intercepts: `**/api/trpc/notes.findByCriteria*` for tRPC, or `**/api/graphql`
   for GraphQL.

<!-- setup:end -->

## Theme

Set the variables that change in `src/styles.css`, after the imports:

```css
:root {
  --primary: oklch(0.45 0.12 155);
}

.dark {
  --primary: oklch(0.75 0.12 155);
  --primary-foreground: oklch(0.145 0 0);
}
```

The [README of ui-kit](https://github.com/JSisques/ui-kit#theme) lists them.

`src/core/theme/theme.ts` creates the theme with
[`/theme` of react-kit](https://github.com/JSisques/react-kit#theme). The app is
dark or light as the system says, and follows its changes, until the user
chooses with `ThemeToggle`. The choice is kept in `localStorage` and reaches the
other tabs.

## Languages and texts

The shared texts are in `src/shared/i18n/en.json` and `es.json`, and each
context has its own in `src/contexts/<name>/i18n/`. `src/i18n.ts` joins them,
with the ones of a context under its name<!-- setup:if notes --> (`notes.noteList.title`)<!-- setup:end -->. Both
languages need the same keys (a test checks it). The errors of the API are
translated by their `code`, with the texts of react-kit. The language is the
saved choice, then the one of the browser, and English when there is no text for
it.

To add a language, add its JSON file in each `i18n/` folder, add it to
`resources` and `supportedLngs` in `src/i18n.ts`, and add an `<option>` to
`src/shared/components/language-select/`.

## Structure

```text
src/
  main.tsx      builds the dependencies and renders the app
  app.tsx       providers and routes
  i18n.ts       starts the languages and joins the texts
  core/         dependencies, the session, logger, the theme and test providers
  shared/       components, hooks, the root layout and texts
  contexts/     one folder for each bounded context
    # setup:if notes
    notes/      the example bounded context
      api/             calls to the API and their types
      components/      note table, its form and the create, edit and delete dialogs
      hooks/           the list, the creation, the update and the delete
      screens/         note list
      i18n/            its texts
    # setup:end
```

The folders and file names are enforced by lint: see the
[frontend conventions](https://github.com/JSisques/eslint-config/blob/main/docs/contexts.md).
Every component, screen and layout has a spec and a story.

The hooks give the dependencies of `useDependencies`
(`src/core/dependencies/`) to the functions of `api/`. Each function uses the
client of its module, unless a spec or a story gives another one.

## Add a context

`pnpm gen:context`, from the root, creates it in the API and, with `--web`, here:
see
[how to add a context to the API](../api/README.md#add-a-context). It writes the
list with its dialogs, adds the route and joins the texts in both languages.

By hand, or for another screen:

1. Create `src/contexts/<name>/` with the folders that it needs<!-- setup:if notes -->, following `notes`<!-- setup:end -->.
2. Add the route of its screen in `app.tsx`.
3. Add its texts in its `i18n/` folder, and join them in `src/i18n.ts`.

<!-- setup:if template -->

## Remove the example

1. Delete `src/contexts/notes/`, `src/app.spec.tsx` and
   `src/core/testing/fake-note-clients.ts`.
2. In `app.tsx`, change `<NoteListScreen />` to `null`: without a route for `/`
   the layout does not show. Remove the `notes` texts of `src/i18n.ts`, with their
   imports. In `src/i18n.spec.ts`, remove the line that expects a text of
   `notes`. Remove `errors.NOTE_NOT_FOUND` from `src/shared/i18n/`.
3. Delete `apps/e2e/tests/notes.spec.ts`.
4. Run `pnpm run graphql` from the root, to write the
   [types of GraphQL](#graphql-documents) again.

The specs of `core/dependencies/` call the endpoints of the notes on a fake
server, so they keep passing.

## Remove the app

1. Delete `apps/web/`.
2. [Remove the tests in a browser](../e2e/README.md#remove-the-tests).
3. Take it out of [Compose](../../infra/compose/README.md#the-web-app) and of
   [Kubernetes](../../infra/kubernetes/README.md#deploy-without-one-of-the-apps).
4. Delete its lines from the READMEs of the root, `apps/api/`, `infra/` and
   `infra/compose/`, and from `AGENTS.md`.
5. In the `generator` job of `.github/workflows/ci.yml`, delete `--web` and the
   step of the browser.
6. Run `pnpm install`.

<!-- setup:end -->
