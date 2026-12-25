# Feature: adopt `@jsisques/eslint-config` 3.0.0

Issue #50 asks for the update. The release brings the rules of several tracking issues at once, and no rule may be disabled, so their work is here too.
Branch: `build/eslint-config-3`. The acceptance criteria of each issue are part of its spec.

## Specs

- S1 (#50): "`CreateNoteHandler` has no method that exists only to avoid a local variable"; "No rule is disabled or lowered to a warning"; the README says that the lint enforces the builder.
- S2 (#51): "No value object of `notes` has a props interface"; "The values accepted and rejected do not change, and neither do the error codes of the API".
- S3 (#60): "`NOTE_TITLE_MAX_LENGTH` and `NOTE_CONTENT_MAX_LENGTH` do not exist"; "The JSON schema of the MCP tool does not change"; `db:migration:check` finds no change.
- S4 (#57): entity first in the use cases; "The MCP tools are `note-create` and `note-find-by-criteria`"; "The GraphQL input is `NoteCreateInput`, and its queries and mutations do not change"; "The commit is only the rename: no change of behavior".
- S5 (#61): "The JSON of REST, GraphQL and MCP is the same as before, checked with tests that compare the whole body and not only some fields"; "A test proves that a field added to the view model does not reach REST or MCP"; "Each DTO file has one DTO"; the steps to remove a transport still work.
- S6 (#52): "The README explains where plain values become value objects".
- S7 (#55): the README says that the lint enforces the shape of events; "The JSON of `NoteCreatedEvent` does not change".

## Tasks

Inline, but T4 by a worker (context limit). The lint is green only from T4 on, because the update comes first.

- [x] T1 (S1): update the version and simplify the handler.
- [x] T2 (S2, S3): value objects take their value and hold their limits.
- [x] T3 (S4): rename the use cases.
- [x] T4 (S5): one response DTO per file, and mappers for REST and MCP.
- [x] T5 (S1, S5, S6, S7): README, and the checks by hand of #50, #52 and #55.

## Log

- L1 (user, verbatim): "Haz esta issue http://github.com/JSisques/scaffold/issues/50"
- L2 (evidence): with 3.0.0 and no other change, lint reports 19 errors: DDD-8 (#51), DDD-15 (#60), DDD-19 (#57), DDD-20 and NEST-3 (#61). The rules of #50, #52 and #55 report nothing.
- L3 (decision): one pull request, over the usual size: the version and its rules cannot be split without a red CI, and #50 asks for it. Each task is a commit.
- L4 (evidence): the MCP tool list, the GraphQL schema and the REST and MCP bodies of the built app are the same before and after, but for the names of S4.
- L5 (evidence): lint fails, each checked by hand and reverted, with: `new NoteAggregate()` in the handler, a `static create`, a value object without `brand`, a `string` field in the command, a value object in its input, `aggregateType: "Note"`, the class `Note`, and `data` renamed.
- L6 (evidence): an independent verifier found S1 to S7 met. Its advice is done: tests that the tools and the controller use their mappers, and two corrections in the README.
