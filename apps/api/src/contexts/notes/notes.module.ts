import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
// tRPC
import { AuthenticationModule } from "@/core/auth/authentication.module";
import { NoteCreateHandler } from "./application/commands/note-create/note-create.handler";
import { NoteFindByCriteriaHandler } from "./application/queries/note-find-by-criteria/note-find-by-criteria.handler";
import {
  NOTE_BUILDER_FACTORY_TOKEN,
  NoteBuilderFactory,
} from "./domain/builders/note/note-builder.factory";
import { NOTE_READ_REPOSITORY_TOKEN } from "./domain/repositories/note-read/note-read.repository";
import { NOTE_WRITE_REPOSITORY_TOKEN } from "./domain/repositories/note-write/note-write.repository";
import { NoteEntity } from "./infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteMapper } from "./infrastructure/persistence/mikro-orm/mappers/note/note.mapper";
import { NoteReadMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { NoteWriteMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/note-write-mikro-orm/note-write-mikro-orm.repository";
import { NoteGrpcController } from "./transport/grpc/controllers/note-grpc/note-grpc.controller";
import { NoteGrpcMapper } from "./transport/grpc/mappers/note-grpc/note-grpc.mapper";
import { NoteResolver } from "./transport/graphql/resolvers/note/note.resolver";
import { NoteMcpMapper } from "./transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { NoteCreateTool } from "./transport/mcp/tools/note-create/note-create.tool";
import { NoteFindByCriteriaTool } from "./transport/mcp/tools/note-find-by-criteria/note-find-by-criteria.tool";
import { NoteController } from "./transport/rest/controllers/note/note.controller";
import { NoteRestMapper } from "./transport/rest/mappers/note-rest/note-rest.mapper";
import { NoteTrpcMapper } from "./transport/trpc/mappers/note-trpc/note-trpc.mapper";
import { NoteRouter } from "./transport/trpc/routers/note/note.router";

// Each transport is its own group of lines, so it can be removed alone.
@Module({
  imports: [
    MikroOrmModule.forFeature([NoteEntity]),
    // tRPC and gRPC
    AuthenticationModule,
  ],
  controllers: [
    // REST
    NoteController,
    // gRPC
    NoteGrpcController,
  ],
  providers: [
    NoteCreateHandler,
    NoteFindByCriteriaHandler,
    { provide: NOTE_BUILDER_FACTORY_TOKEN, useClass: NoteBuilderFactory },
    NoteMapper,
    {
      provide: NOTE_WRITE_REPOSITORY_TOKEN,
      useClass: NoteWriteMikroOrmRepository,
    },
    {
      provide: NOTE_READ_REPOSITORY_TOKEN,
      useClass: NoteReadMikroOrmRepository,
    },
    // REST
    NoteRestMapper,
    // GraphQL
    NoteResolver,
    // gRPC
    NoteGrpcMapper,
    // MCP
    NoteMcpMapper,
    NoteCreateTool,
    NoteFindByCriteriaTool,
    // tRPC
    NoteTrpcMapper,
    NoteRouter,
  ],
})
export class NotesModule {}
