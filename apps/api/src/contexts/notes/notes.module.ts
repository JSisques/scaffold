import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { CreateNoteHandler } from "./application/commands/create-note/create-note.handler";
import { FindNotesHandler } from "./application/queries/find-notes/find-notes.handler";
import {
  NOTE_BUILDER_FACTORY,
  NoteBuilderFactory,
} from "./domain/builders/note/note-builder.factory";
import { InvalidPageSizeException } from "./domain/exceptions/invalid-page-size/invalid-page-size.exception";
import { NOTE_READ_REPOSITORY } from "./domain/repositories/note-read/note-read.repository";
import { NOTE_WRITE_REPOSITORY } from "./domain/repositories/note-write/note-write.repository";
import { NoteEntity } from "./infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteMapper } from "./infrastructure/persistence/mikro-orm/mappers/note/note.mapper";
import { NoteReadMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { NoteWriteMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/note-write-mikro-orm/note-write-mikro-orm.repository";
import { NoteResolver } from "./transport/graphql/resolvers/note/note.resolver";
import { CreateNoteTool } from "./transport/mcp/tools/create-note/create-note.tool";
import { FindNotesTool } from "./transport/mcp/tools/find-notes/find-notes.tool";
import { NoteController } from "./transport/rest/controllers/note/note.controller";

// Each transport is its own group of lines, so it can be removed alone.
@Module({
  imports: [
    MikroOrmModule.forFeature([NoteEntity]),
    HttpErrorsModule.forFeature({ [InvalidPageSizeException.CODE]: 400 }),
  ],
  controllers: [
    // REST
    NoteController,
  ],
  providers: [
    CreateNoteHandler,
    FindNotesHandler,
    { provide: NOTE_BUILDER_FACTORY, useClass: NoteBuilderFactory },
    NoteMapper,
    { provide: NOTE_WRITE_REPOSITORY, useClass: NoteWriteMikroOrmRepository },
    { provide: NOTE_READ_REPOSITORY, useClass: NoteReadMikroOrmRepository },
    // GraphQL
    NoteResolver,
    // MCP
    CreateNoteTool,
    FindNotesTool,
  ],
})
export class NotesModule {}
