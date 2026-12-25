import type {
  ICommandHandler,
  IQueryHandler,
} from "@jsisques/ddd-kit/application";
import type { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import type { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";

/** What the hooks of this context need. `main.tsx` builds it. */
export interface INoteDependencies {
  readonly findByCriteria: IQueryHandler<NoteFindByCriteriaQuery>;
  readonly create: ICommandHandler<NoteCreateCommand>;
}

declare module "@/core/dependencies/dependencies" {
  interface IDependencies {
    readonly notes: INoteDependencies;
  }
}
