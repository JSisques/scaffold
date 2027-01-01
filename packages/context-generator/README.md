# context-generator

Creates a bounded context in the api, following `apps/api/src/contexts/notes`,
with its specs and e2e tests, and imports its module. If asked, also in the web
app, following `apps/web/src/contexts/notes`. From the root:

```sh
pnpm gen:context
```

It asks for what is not given as an argument, then checks every answer before it
changes any file. It formats what it writes, writes the OpenAPI document and the
GraphQL schema of the chosen transports, and prints the next steps. It does not
create the migration, because it has to be read first.

`pnpm gen:worker`, which creates another worker app, is also here: see
[The workers](#the-workers).

## Arguments

```sh
pnpm gen:context --context invoices --entity invoice --plural invoices \
  --field title:string:min=1:max=120 --field dueAt:date:optional \
  --operations create,search,update,delete --transports rest,graphql,mcp,trpc
```

| Argument       | What it is                                                      |
| -------------- | --------------------------------------------------------------- |
| `--context`    | Name of the context, its folder and its module                  |
| `--entity`     | Name of the entity in singular: classes, table and MCP tools    |
| `--plural`     | Name in plural: route, procedures, query and permissions        |
| `--field`      | `name:type[:optional][:min=1][:max=120]`, repeated              |
| `--operations` | `create`, `search`, `update`, `delete`                          |
| `--transports` | `rest`, `graphql`, `mcp`, `trpc`. Without it, none              |
| `--web`        | `rest`, `trpc`, `graphql`: the client of the web app, if wanted |
| `--help`       | Prints this                                                     |

With `--context`, `--entity`, `--plural`, `--field` and `--operations` there is
no question, so it also works without a terminal.

Names are kebab-case and fields camelCase. The types are:

- `string`: the limits are lengths. Without `max` the column is a `text`, and the
  list does not filter or sort on it.
- `integer`: without a limit, the one of `integer` in PostgreSQL.
- `number`: a `double precision`.
- `boolean`
- `date`: a date and time with its offset, in ISO 8601.

An optional field is `null` when it has no value. An update leaves out what does
not change, and clears an optional field with `null`.

A transport, a client of the web app or a web app that was removed from the
repository is not offered, and is refused as an argument.

## The web app

With `--web`, which needs `search` and the transport of that name, it creates
`apps/web/src/contexts/<context>/` with the functions of `api/` of that client, the
hooks, the table, the form, the dialogs and the screen of the chosen operations,
with their specs and stories. It adds the route `/<plural>` in `app.tsx`, joins
the texts in `i18n.ts`, adds the text of the not found error (with `update` or
`delete`) and, if `apps/e2e` exists, writes `apps/e2e/tests/<context>.spec.ts`.

- The labels come from the names of the fields. In Spanish only the fixed texts
  are translated: translate the names in the `i18n/es.json` of the context.
- A `string` without `max`, or longer than 255, is a `Textarea`. A `boolean` is
  a checkbox, or a select with "Not set" when it is optional. A `date` is a
  `datetime-local`, in the time of the user.
- An empty optional field is sent as `null`. An update sends what changed.
- The list sorts on what the api sorts, and the search box filters the first
  `string` with a `max`. Without one there is no search box.
- Without `create`, the browser test cannot make data: it only checks the screen
  and its texts.

With `--web`, the context cannot be named `app`, `errors`, `shared`, `kit` or
as other shared texts, the plural cannot start with `api` (the proxy of the web
app would send it to the api), the entity cannot be `data`, `dependencies` or
`http-client`, and no field can be `root`.

## Where each template is

| File in `src/templates/api/` | What it writes                                           |
| ---------------------------- | -------------------------------------------------------- |
| `domain.ts`                  | Value objects, view model, aggregate, builder, events    |
| `application.ts`             | Commands, query, service, permissions, filter fields     |
| `infrastructure.ts`          | ORM entity, mapper, repositories                         |
| `module.ts`                  | The module                                               |
| `rest.ts`, `graphql.ts`      | Each transport                                           |
| `mcp.ts`, `trpc.ts`          | Each transport                                           |
| `e2e.ts`                     | The e2e specs of `apps/api/test`                         |
| `samples.ts`                 | The values that the generated tests use                  |
| `symbols.ts`                 | Where each name of the libraries and the core comes from |

| File in `src/templates/web/` | What it writes                                |
| ---------------------------- | --------------------------------------------- |
| `api.ts`                     | The functions of the client, GraphQL included |
| `hooks.ts`                   | The hooks                                     |
| `form.ts`, `table.ts`        | The form and the table                        |
| `dialogs.ts`, `screen.ts`    | The dialogs and the screen                    |
| `utils.ts`                   | The fake client of the specs, and the dates   |
| `texts.ts`                   | The texts in English and Spanish              |
| `e2e.ts`                     | The test in a browser                         |
| `symbols.ts`                 | Where each name of the libraries comes from   |

`src/output/edits.ts` has the changes to files that exist.

A template writes the body of a file without its imports. `src/output/imports.ts`
adds the ones that the body reads: the names that other templates declare are
found in them, and the rest are listed in `symbols.ts`. A class that a file only
uses as a type goes in the `types` of the file.

## The workers

`pnpm gen:worker --name example` creates `apps/example-worker`. When to use it is in
[the README of the worker](../../apps/worker/README.md#add-a-context-or-a-worker).

| Argument      | What it is                                           |
| ------------- | ---------------------------------------------------- |
| `--name`      | Its name, without `worker`. With it, no question     |
| `--heartbeat` | With the example of a scheduled task. Without it, no |
| `--help`      | Prints this                                          |

It has no templates: `src/worker/generation.ts` copies the base of `apps/worker` and
changes the names, so a change there reaches the next worker. Only the README and
`contexts.module.ts` are written by it. It copies:

- the files of `ROOT_FILES`
- `src/`, without the contexts and the migrations
- `test/`, but only the `.e2e-spec.ts` files of `BASE_SPECS`
- with `--heartbeat`, that context, with its entity and table renamed, and its `test/heartbeat*.e2e-spec.ts`

If you add to the base a file outside `src/` and `test/`, or a spec that needs no
context, add it to those lists. It also copies the services `worker` and
`worker-migrate` of `infra/compose`, and updates the lockfile with `pnpm install`.

## Change a template and check it

```sh
pnpm exec turbo run check-types lint test --filter=@repo/context-generator
```

Its specs do not compile what is generated. For that, run the generator in a copy
of the repository, outside of it, with fields of the types that you changed, and
there run `pnpm run check`, `pnpm run test` and, after creating and applying the
migration, `pnpm --filter @repo/api test:e2e` and, for the web app,
`pnpm --filter @repo/e2e test:e2e`, as [AGENTS.md](../../AGENTS.md) says.
