# Update and delete in the notes example

Issue: https://github.com/JSisques/scaffold/issues/119. Two pull requests: the API (`feat/notes-update-delete`), then the web app, stacked on it.

## Specs

- S1. "An update changes only the fields it receives." / "An update leaves the fields it does not receive as they were". The database too: "al actualizar solo se actualizasen en db los cambios que se actualizan, no la fila entera".
- S2. "Invalid values are rejected and the note does not change".
- S3. "A note that does not exist gives a domain exception of its own, `404` in REST, declared with `HttpErrorsModule.forFeature`", "and a clear error in GraphQL, MCP and tRPC".
- S4. "Of two updates that start from the same version, only one is saved, and the other answers 409 in REST". The client does not send a version (L2).
- S5. "The delete removes the row." No soft delete.
- S6. "Each operation publishes its event only after the commit": `update()` records `NoteUpdatedEvent`, `delete()` records `NoteDeletedEvent`.
- S7. "A note can be updated and deleted from REST, GraphQL, MCP and tRPC, tested end to end with PostgreSQL": use cases `note-update` and `note-delete`, `PATCH /notes/:id`, `DELETE /notes/:id`, a mutation or a tool in the others. gRPC too: `UpdateNote` and `DeleteNote` (L2).
- S8. "A note can be updated and deleted from the web app with each of its clients: REST, tRPC and GraphQL": `updateNote` and `deleteNote`, hooks `use-note-update` and `use-note-delete`, "edit dialog, from the row of the table", "delete with a confirmation, from the row of the table".
- S9. "the list refreshes after an update or a delete, and the errors (invalid values, `404` and `409`) are shown to the user in both languages."

## Tasks

- [x] T1. Domain, application and persistence (S1-S6). Inline.
- [x] T2. REST, GraphQL, MCP, tRPC and gRPC, with their documents and READMEs (S1-S7). Inline.
- [x] T3. Pull request of the API.
- [x] T4. Web clients, hooks, dialogs, table and texts (S8, S9). Inline.
- [x] T5. Browser tests and pull request of the web app (S8, S9).

## Log

- L1. "Tenemos que hacer esta https://github.com/JSisques/scaffold/issues/119"
- L2. Decisions of the user: gRPC is included, and two pull requests. On the client sending the version that it read: "Te estas liando, ten en cuenta que esto es un tempalte no una app de notas al uso, lo que si que estaría bien es que al actualizar solo se actualizasen en db los cambios que se actualizan, no la fila entera". So it does not send it.
- L3. nestjs-kit already answers 409 for `VersionConflictException`, and its write repository assigns to the loaded row, so MikroORM writes only what changed.
- L4. T1 done: 249 unit tests, and `notes-persistence` against PostgreSQL checks the SQL of an update. `Command` already has an `id`, so the commands call theirs `noteId`; the input keeps `id`, for the pointer `#/id`.
- L5. Every operation answers `{ id }`, as `createNote` does, except `DELETE /notes/:id`, which answers 204 with no body.
- L6. T2 done: 273 unit tests of the api and 372 end to end, all with PostgreSQL and Redis. An update without fields is accepted: it adds one to the version and publishes its event.
- L7. T3 done: https://github.com/JSisques/scaffold/pull/147, with its CI in green.
- L8. T4 and T5 done: 76 tests of the web app, and 10 in a browser with REST. With tRPC and with GraphQL 9 of 10 pass: the other one intercepts the path of REST, as "Remove REST" of the README says.
- L9. Seen once in 12 runs, not caused by this change and not fixed: a note created while a filtered list loads for the first time can leave the list on "No notes found".
- L10. Review of the user on the API: "por qué hacer un tipo cuando literal podemos usar la interfaz del agregado [...] con un partial y un pick". `INoteChanges` is now `Partial<Pick<INoteProps, "title" | "content">>`. The envelope of the events, `IDeleteRepository` and the lint rules go in issues of the kits.
