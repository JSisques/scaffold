# Feature: review of the `notes` example, folder by folder

The user defines how each folder of `apps/api/src/contexts/notes` must look; the example and `@jsisques/eslint-config` then follow it.
Branch: `refactor/notes-example`. The lint rules live in the repository `JSisques/eslint-config`.

## Specs

- S1 (user): "en el ddd-kit tenemos builders, habría que usarlo en vez del create static del agregado, el create me gusta como metodo, así acostumbro a hacerlo y solo genera el evento de creación". Chosen: builder + factory + instance `create()`, as in `house-radar`; the builder generates the id when it is missing.
- S2 (user choice): `createdAt` is the `DateValueObject` of the kit, with no class of its own.
- S3 (user choice): `NoteCreatedEvent` carries all the data of the note; the aggregate exposes `toPrimitives()`.
- S4 (user choice): new rules in eslint-config: aggregates are built only in their builder; no static methods in aggregates; `brand` is required in value objects, as `typeof` the class (L3).
- S5 (user): "Podemos revisar carpeta por carpeta el ejemplo para definir realmeente como lo quiero?"
- S6 (user): a value object of one value takes the value; one with several takes props: "tambien podemos tener un value object de dimensiones por ejemplo que si que tiene que aceptar props (las 3 dimensiones por ejemplo) y en otros solo un valor". The id comes from `NoteId.generate()`, and the maximum lengths are domain constants.
- S7 (user): "todo lo que veas que se pueda hacer o comprobar de manera determinista hazlo o preguntame para crear la issue correspondiente"
- S8 (user): the fields of a command are value objects; its input has primitives and the constructor of the command converts them, so the handler receives value objects.

## Tasks

- [x] T1 (S1, S2, S3): `domain/aggregates`, `domain/builders`, `domain/primitives`, the event and their callers. Route: inline.
- [x] T2 (S4): moved to #50, #52 and #55.
- [x] T3a (S6, S7): `domain/value-objects`: `NoteId.generate()`, maximum lengths as domain constants, `db:migration:check` in CI. Route: inline.
- [x] T3b (S6): moved to #51.
- [x] T3c (S5): `domain/events`, `view-models`, `repositories` and `exceptions`. Route: inline.
- [x] T4a (S8): value objects in `CreateNoteCommand`; the MCP schema of `find-notes` takes the operators, directions and fields from the kit and `NOTE_FILTER_FIELDS`. Route: inline.
- [x] T4c (S5): the filter fields by their type, moved to #53 and #54.
- [x] T4b (S5): the rest of `application`, defined in #57 and #62.
- [x] T5 (S5): `infrastructure`, reviewed: no change.
- [x] T6 (S5): `transport`, defined in #58, #59 and #61.

## Log

- L1 (user, verbatim): "Estoy revisando el scaffold el contexto de pruebas que tenemos de notes y no me convence, y si lo has puesto así es porque el lint de eslint nuestro te ha dejado no?. Por ejemplo: en el ddd-kit tenemos builders, habría que usarlo en vez del create static del agregado, el create me gusta como metodo, así acostumbro a hacerlo y solo genera el evento de creación. Podemos revisar carpeta por carpeta el ejemplo para definir realmeente como lo quiero? Por ejemplo esto no se que es ni para que sirve declare protected readonly brand: "NoteId";"
- L2 (user answers): pattern "Sí, tal cual"; createdAt "DateValueObject del kit"; event "Todos los datos de la nota"; lint: the three rules of S4.
- L3 (user, verbatim): "Y no se puede hacer algo así mejor declare protected readonly brand: NoteId.class;?". `NoteId.class` is not TypeScript; `typeof NoteId` is, and a compile probe proved that it rejects a sibling value object.
- L4 (finding): `file-composition` of eslint-config rejects a local `const` in a handler, so `CreateNoteHandler` has a private `store(note)`. T2 allows it, then `execute` reads build, `create()`, `save`.
- L5 (evidence): T1: 63 unit and 59 e2e tests, root check exit 0, with Node 26.
- L6 (user, verbatim): "No hagas aqui el cambio en eslint crea la issue super detallada en el repo y ya lo hago alli mientras aqui seguimos revisando". Published as JSisques/eslint-config#66.
- L7 (user, verbatim): "1. me parece bien pero ten en cuenta que tambien podemos tener un value object de dimensiones por ejemplo que si que tiene que aceptar props (las 3 dimensiones por ejemplo) y en otros solo un valor. 2. si. 3. me parece bien. Por cierto todo lo que veas que se pueda hacer o comprobar de manera determinista hazlo o preguntame para crear la issue correspondiente"
- L8 (evidence): the constructor of value objects is JSisques/eslint-config#69. T3a: 64 unit and 59 e2e tests; `db:migration:check` exits 1 when the title limit changes with no migration, and 0 otherwise, without a database.
- L9 (user, verbatim): "Yo lo que suelo hacer es que esos campos son ya value objects [...] el input recibe los primitivos es decir number string o lo que sea y luego hace algo como this.title = new TitleValueObject("Patata") y así al handler ya le llegan los value objects sabes? No se a quien le cae la responsabilidad de comprobar eso si es del kit o del lint"
- L10 (evidence): T4a: 64 unit and 59 e2e tests; an invalid title still answers 400 `INVALID_STRING` by REST and MCP; the JSON schema of `find-notes` is identical. The handler spec now reads the events inside `save` (finding R3-001 of the native review of f723b76, approved).
- L11 (user, verbatim): "Sobre el 2. No, value object tiene que ser" (booleans in commands). The rule for commands is JSisques/eslint-config#70; T2 also waits for it.
- L12 (user, verbatim): "Cada vez que crees una issue en otro repo crea en este la de "seguimiento"". Tracking issues: #50 (eslint-config#66), #51 (eslint-config#69), #52 (eslint-config#70), #53 (ddd-kit#462). T2, T3b and T4c are done through them.
- L13 (user answers): `NoteCreatedEvent` generates its own metadata ("El evento") and carries plain values ("Primitivos"): the code already does both. JSisques/nestjs-kit#69 has its tracking issue #54, which blocks #53.
- L14 (user, verbatim): "Vale puntualizacion no me gusta lo de note lo cambiaria por data y esto aggregateType lo sacaria del aggregate.class es decir NoteAggregate.class, recuerda, son reglas deterministas." Done: `data`, `aggregateType: NoteAggregate.name` and the class renamed to `NoteAggregate`. Rules: JSisques/eslint-config#74, tracked by #55.
- L15 (user, verbatim): "y tambien necesito un ejemplo de evento de integración usando el kit". Shown in the conversation; adding it to the template waits for the user's decision.
- L16 (user, verbatim): "Crea ambas issues si". The integration event example is out of this branch: JSisques/eslint-config#75 for the folder of the contracts, and #56 for the template, which also tracks it.
- L17 (user, verbatim): "1. Ok. 2. Compruebalo antes de hacer nada. 3. view model es´ta ok". 1: `InvalidPageSizeException` removed, each transport passes `maxPageSize` and answers `INVALID_REQUEST`. 2: checked in the source of nestjs-kit (`whereId` accepts a value object or its primitive), then `INoteReadRepository` takes `NoteId`. 63 unit and 60 e2e tests.
- L18 (user, verbatim): "3. Crea las issues y no modifiques codigo vamos solo a definir todo lo que queda". Then: "La 77 va en ddd kit. y si estoy de acuerdo con las 6 que dices". The rest of the review is defined in issues #57 to #62; `infrastructure` needs no change. T2, T3b, T4b, T4c, T5 and T6 continue there, not in this branch.
- L19 (user, verbatim): "Crea la pr cuando pase el ci mergea y limpia".
