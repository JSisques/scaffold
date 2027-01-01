# Feature: setup script

Issue: [#29](https://github.com/JSisques/scaffold/issues/29). Branch: `feat/setup-script` (from `origin/main` 19b1ca7).
`pnpm run setup` removes what a new project does not need from the template, and renames it.

## Specs

- S1 (#29): "After setup, the old project name no longer appears in the files the script is responsible for."
- S2 (#29): "Deselecting a transport removes its modules, tests and dependencies, and nothing left in the repository references them."
- S3 (#29): "Deselecting REST also removes its `/v1` versioning (#89), and GraphQL, MCP and health keep their paths. The script does not ask about the version."
- S4 (#29): "The web app keeps one client, and its hooks use it. The script does not leave it calling a transport that was removed." "It only offers the transports that the api keeps."
- S5 (#29): "Deselecting an app removes its code, its Compose services and its CI steps, and the other app starts and passes its checks." "At least one."
- S6 (#29): "Redis is removed when nothing selected uses it." "When the api does not enqueue jobs, it has no dependency on Redis or BullMQ."
- S7 (#29): "Removing the `heartbeat` example leaves a worker that starts and passes its checks." "Removing the `notes` example leaves an API that starts and passes its checks."
- S8 (#29): "`pnpm install --frozen-lockfile`, `pnpm run check` and the API tests pass for every supported combination of options."
- S9 (#29): "An invalid project name is rejected with a clear message before any file changes." "The script refuses to run when there are uncommitted changes, so its result can be reviewed and undone with git."
- S10 (#29): "The same choices can be passed as arguments, so the script can run without prompts and be tested in CI."
- S11 (#29): "After setup, the version, changelog and release-please manifest are back to their initial state, with no scaffold releases in them."
- S12 (#29): "If the user chooses to delete the script, its files, dependencies, `package.json` entry and README section are removed; otherwise they stay and keep working."
- S13 (#29): "The README explains how to use it." "Runs the project checks and prints the next steps."
- S14 (#29, comment): "It runs once, just after cloning, so it only has to know the worker of the template and not the generated ones." "When it removes a transport or the worker, it also removes their options from the generators, and those must keep working." "Deleting the setup script does not delete the generators."
- S15 (L2): it also asks for the integration events and for Kubernetes.

## Design

- **Markers (L2).** A file that mixes technologies says which lines belong to each: `setup:if graphql` and `setup:end` in a comment of its language. At the end of a line of code, it is only for that line. In Markdown, both on one line are for the text between them. `a|b` and `a&b` combine them. There is no mark for what is missing: a second run could not write it again.
- **Whole files** are a list in `packages/setup`. Each path has to exist, so the list cannot get old in silence. `package.json` has no comments, so its lines are a list too.
- **Imports are not marked:** the script removes the names that a file no longer uses.
- **If the script stays, so do the markers of what was kept,** and it remembers what was removed: a second run can remove more.
- **Rules between choices,** from how the template is built: the web app needs the api; its session endpoints are REST, so with the web app `/v1/auth` and its versioning stay. The jobs need the worker, REST and `notes`, which their example uses. gRPC needs `notes`, whose contract is the only one. The api needs one transport.
- **Every combination is checked in memory** by a spec: no import of a removed file, no name of a removed technology. CI runs the script and every check for a few of them.

## Tasks

- [x] T1 (S7): the e2e tests of the api that check generic behaviour do not use `notes`. Route: delegated. 
- [x] T2 (S1, S9, S10, S11, S12): the package: markers, answers, rename, release, command. Route: inline.
- [x] T3 (S2, S3, S6, S7, S15): the api and the contracts. Route: inline.
- [x] T4 (S5, S6, S7): the worker. Route: inline.
- [x] T5 (S4, S5): the web app and its browser tests. Route: inline.
- [x] T6 (S5, S15): infra and CI. Route: inline.
- [x] T7 (S2, S13, S14): READMEs, `AGENTS.md` and the generators. Route: delegated, two workers.
- [x] T8 (S8): the spec of every combination, and the CI job. Route: inline.

## Log

- L1 (user, verbatim): "Tenems¡os que hacer esta issue https://github.com/JSisques/scaffold/issues/29"
- L2 (user, decisions): optional parts to ask for besides the issue: "Eventos de integración" and "Kubernetes". Mechanism: "A: marcadores en el código (recomendado)".
- L3 (evidence, S2-S6): `template.spec.ts` prepares 1804 combinations in memory: no import, name or link of what is gone.
- L4 (evidence, S5-S8, S14): `.github/scripts/check-setup.sh` passes in copies of the repository for its seven cases: setup, frozen install, `check`, `test`, migrations, e2e, browser, images and both generators. `check-backups.sh` passes in a project, and `check-kubernetes.sh` in three: only the worker, no examples, everything.
- L5 (finding, S1): a name with a hyphen broke SQL with the name of the database unquoted, in `restore.sh` and in a test. Quoted.
- L6 (finding, S7): without a route for `/` the layout of the web app does not show, so there was no "Sign in". The manual steps of the README had the same fault.
- L7 (independent verification): a second run left broken sentences, because the first one removed the texts marked `!a`; arguments given twice, or that a second run cannot use, were ignored; the generator named the transports that were gone. Fixed, each with a test. `template.spec.ts` also looked for GraphQL with a wrong expression.
