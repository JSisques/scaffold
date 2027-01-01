# setup

Turns this template into a project: removes what you do not choose, and gives it its
name. Run it once, in a repository that you have just created:

```sh
pnpm install
pnpm run setup
```

Not `pnpm setup`, which is a command of pnpm. It needs everything committed, so that
you can read what it changes with `git diff` and undo it with git.

Run it before `pnpm gen:context` and `pnpm gen:worker`: it does not know what they
create.

It asks, and then:

1. Removes the code, tests, dependencies, configuration and documents of what you did
   not choose, and the example tables from the migrations.
2. Writes the name everywhere: packages, database, images and documents.
3. Leaves the version, the changelog and the releases as in a new project.
4. Installs, writes the generated files again, and runs `check` and `test`.

An answer that is not valid changes nothing. If a check fails at the end, the files are
already written.

> **Only for a project without data.** It deletes migrations: a database where they
> were applied does not match any more. Remove the one of your machine with
> `docker compose -f apps/api/docker-compose.yml down -v`.

## Arguments

With `--name` and `--apps` there is no question, and what you do not give is not kept:

```sh
pnpm run setup --name my-project --description "What it does" \
  --apps api,worker,web --transports rest,graphql --web-client rest \
  --notes --heartbeat --jobs --events --kubernetes
```

| Argument        | What it keeps                                         | Needs                          |
| --------------- | ----------------------------------------------------- | ------------------------------ |
| `--name`        | The name, in kebab-case                               |                                |
| `--description` | The description, in one line                          |                                |
| `--apps`        | `api`, `worker`, `web`                                | The api or the worker          |
| `--transports`  | `rest`, `graphql`, `mcp`, `trpc`, `grpc`              | The api, which needs one       |
| `--web-client`  | `rest`, `trpc`, `graphql`: how it calls the api       | The web app, and the transport |
| `--notes`       | The example of the api and of the web app             | The api                        |
| `--heartbeat`   | The example of the worker                             | The worker                     |
| `--jobs`        | The api asks the worker for jobs                      | Both, REST and `--notes`       |
| `--events`      | The integration events: the outbox and their consumer | The api                        |
| `--kubernetes`  | `infra/kubernetes`                                    |                                |
| `--setup`       | This script                                           |                                |

- **The web app needs the api.** Its sign in uses REST, so with the web app the
  endpoints of the session and their `/v1` stay, also without `rest`.
- **gRPC needs `--notes`:** the only contract is the one of the notes.
- **Redis** stays with the worker, the jobs or the events.

If you keep the script, you can run it again to remove more. It no longer changes the
name, the description or the releases.

The files that git ignores are not touched, so an app that is removed leaves its folder
if it has one, such as its `.env`.

## When you change the template

A file that only one part needs is in `PATHS` of `src/removals.ts`. In a file that
several parts share, mark the lines in a comment:

```ts
// setup:if graphql
GraphqlModule.forRoot({ maxComplexity: 100 }),
// setup:end
mcpModule, // setup:if mcp
```

| Mark                              | What it covers                             |
| --------------------------------- | ------------------------------------------ |
| `setup:if a` … `setup:end`        | The lines between both. They can be nested |
| `setup:if a` at the end of a line | That line                                  |
| Both in one line of Markdown      | The text between them                      |
| `a\|b`, `a&b`                     | One of them, both. `&` goes before         |

The names are the ones of the arguments, `web-rest`, `web-trpc` and `web-graphql` for
the client, and the ones of `hasOf` in `src/parts.ts`, such as `redis`. What has
`template` is never in a project.

- **There is no mark for what is missing:** a second run could not write it again.
- **Do not mark the imports:** the script removes the names that are not used.
- **The `package.json` files have no comments:** their lines are in `KEYS`.

`src/template.spec.ts` prepares every combination in memory, and fails if something
names or imports what is gone. CI also runs the script for some of them, with all their
tests. To try one by hand, use a copy of the repository.
