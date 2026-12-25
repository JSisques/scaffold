import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import type { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import type { INoteWriteRepository } from "@/contexts/notes/domain/repositories/note-write/note-write.repository";

export class NoteCreateHandler implements ICommandHandler<NoteCreateCommand> {
  constructor(private readonly repository: INoteWriteRepository) {}

  execute(command: NoteCreateCommand): Promise<INoteCreateResult> {
    return this.repository.create({
      title: command.title,
      content: command.content,
    });
  }
}
