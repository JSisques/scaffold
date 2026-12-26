# @repo/web

A [React](https://react.dev/) app for the `scaffold` monorepo: a
[Vite](https://vite.dev/) single page application with
[Tailwind CSS 4](https://tailwindcss.com/), on
[`@jsisques/react-kit`](https://github.com/JSisques/react-kit) and
[`@jsisques/ui-kit`](https://github.com/JSisques/ui-kit), organised by contexts
and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).

> **There is no session yet: the app has no sign in** ([#37](https://github.com/JSisques/scaffold/issues/37)).

## Quick start

Start the API first, as [its README](../api/README.md#quick-start) says. Then,
from the repository root:

```sh
pnpm --filter @repo/web dev   # http://localhost:5173
```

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

## The `/api` proxy

The browser calls `/api/...`, and Vite (`dev` and `preview`) sends it to
`http://localhost:3000` without the `/api` prefix, so the API needs no CORS.

**In production**, whatever serves the files of `dist/` has to do the same: send
`/api/*` to the API without the prefix. It also has to answer `index.html` for
any other path that is not a file.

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

The [README of ui-kit](https://github.com/JSisques/ui-kit#theme) lists them. The
first time, the app is dark or light as the system says; then it remembers the
choice of the user.

## Languages and texts

The shared texts are in `src/shared/i18n/en.json` and `es.json`, and each
context has its own in `src/contexts/<name>/i18n/`. `src/i18n.ts` joins them,
with the ones of a context under its name (`notes.noteList.title`). Both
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
  core/         dependencies, logger and test providers
  shared/       components, hooks, the root layout, the theme store and texts
  contexts/
    notes/      the example bounded context
      api/             calls to the REST API and their types
      components/      note table and create dialog
      hooks/           the list and the creation
      screens/         note list
      i18n/            its texts
```

The folders and file names are enforced by lint: see the
[frontend conventions](https://github.com/JSisques/eslint-config/blob/main/docs/contexts.md).
Every component, screen and layout has a spec and a story.

The hooks read `http` with `useDependencies` of `src/core/dependencies/` and
call the functions of `api/`.

## Add a context

1. Create `src/contexts/<name>/` with the folders that it needs, following
   `notes`.
2. Add the route of its screen in `app.tsx`.
3. Add its texts in its `i18n/` folder, and join them in `src/i18n.ts`.

## Remove the example

1. Delete `src/contexts/notes/` and `src/app.spec.tsx`.
2. Remove the route of `app.tsx` and the `notes` texts of `src/i18n.ts`, with
   their imports. In `src/i18n.spec.ts`, remove the line that expects a text of
   `notes`.
