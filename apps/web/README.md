# @repo/web

A [React](https://react.dev/) app for the `scaffold` monorepo: a
[Vite](https://vite.dev/) single page application with
[Tailwind CSS 4](https://tailwindcss.com/), on
[`@jsisques/react-kit`](https://github.com/JSisques/react-kit) and
[`@jsisques/ui-kit`](https://github.com/JSisques/ui-kit), in DDD layers and
linted by [`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).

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

The texts are in `src/core/i18n/en.json` and `es.json`, and both need the same
keys (a test checks it). The errors of the API are translated by their `code`,
with the texts of react-kit. The language is the saved choice, then the one of
the browser, and English when there is no text for it.

To add a language, add its JSON file, add it to `resources` and `supportedLngs`
in `src/core/i18n/i18n.ts`, and add an `<option>` to
`src/shared/presentation/components/language-select/`.

## Structure

```text
src/
  main.tsx      builds the dependencies and renders the app
  app.tsx       providers and routes
  core/         dependencies, languages, logger and test providers
  shared/       theme, language, error message and the root layout
  contexts/
    notes/      the example bounded context
      domain/          view model, value objects, repository interfaces
      application/     note-create command, note-find-by-criteria query
      infrastructure/  REST repositories, mapper and responses
      presentation/    screen, components and hooks
      notes.dependencies.ts
```

The layers and file names are enforced by lint. Every component, screen and
layout has a spec and a story. Only hooks and stores use `application`.

Handlers get their repository in the constructor. `main.tsx` builds them, and
the hooks read them with `useDependencies` of `src/core/dependencies/`.

The lint does not let the spec or the story of a screen, a layout or a store
import it. So the specs use `vi.importActual` and the stories
`import.meta.glob`.

## Add a context

1. Create `src/contexts/<name>/` with the folders above, following `notes`.
2. Declare what its hooks need in `<name>.dependencies.ts`, as
   `notes.dependencies.ts` does.
3. Build it in `main.tsx`, and add the route of its screen in `app.tsx`.
4. Add its texts to `en.json` and `es.json`.

## Remove the example

1. Delete `src/contexts/notes/` and `src/app.spec.tsx`.
2. Remove the `notes` lines of `main.tsx` and `app.tsx`, with their imports. The
   HTTP client of `main.tsx` stays for your own repositories.
3. Remove the `noteList` and `noteCreate` texts from `en.json` and `es.json`.
