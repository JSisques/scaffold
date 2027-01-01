import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { AuthenticationModule } from "@/core/auth/authentication.module";
import { NoteCreateHandler } from "./application/commands/note-create/note-create.handler";
import { NoteDeleteHandler } from "./application/commands/note-delete/note-delete.handler";
import { NoteUpdateHandler } from "./application/commands/note-update/note-update.handler";
import { NoteFindByCriteriaHandler } from "./application/queries/note-find-by-criteria/note-find-by-criteria.handler";
import { AssertNoteExistsService } from "./application/services/write/assert-note-exists/assert-note-exists.service";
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
import { NoteDeleteTool } from "./transport/mcp/tools/note-delete/note-delete.tool";
import { NoteUpdateTool } from "./transport/mcp/tools/note-update/note-update.tool";
import { NoteFindByCriteriaTool } from "./transport/mcp/tools/note-find-by-criteria/note-find-by-criteria.tool";
import { NoteController } from "./transport/rest/controllers/note/note.controller";
import { NoteRestMapper } from "./transport/rest/mappers/note-rest/note-rest.mapper";
import { NoteTrpcMapper } from "./transport/trpc/mappers/note-trpc/note-trpc.mapper";
import { NoteRouter } from "./transport/trpc/routers/note/note.router";

const COMMAND_HANDLERS = [
  NoteCreateHandler,
  NoteUpdateHandler,
  NoteDeleteHandler,
];

const QUERY_HANDLERS = [NoteFindByCriteriaHandler];

const APPLICATION_SERVICES = [AssertNoteExistsService];

const DOMAIN_BUILDERS = [
  { provide: NOTE_BUILDER_FACTORY_TOKEN, useClass: NoteBuilderFactory },
];

const INFRASTRUCTURE_ENTITIES = [NoteEntity];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const INFRASTRUCTURE_MAPPERS = [NoteMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: NOTE_WRITE_REPOSITORY_TOKEN,
    useClass: NoteWriteMikroOrmRepository,
  },
  {
    provide: NOTE_READ_REPOSITORY_TOKEN,
    useClass: NoteReadMikroOrmRepository,
  },
];

const CORE_MODULES = [
  // The status of each exception, for all the transports.
  HttpErrorsModule.forFeature({ NOTE_NOT_FOUND: 404 }),
  AuthenticationModule, // setup:if trpc|grpc
];

// setup:if rest
const REST_CONTROLLERS = [NoteController];
const REST_PROVIDERS = [NoteRestMapper];
// setup:end

// setup:if graphql
const GRAPHQL_PROVIDERS = [NoteResolver];
// setup:end

// setup:if grpc
const GRPC_CONTROLLERS = [NoteGrpcController];
const GRPC_PROVIDERS = [NoteGrpcMapper];
// setup:end

// setup:if mcp
const MCP_PROVIDERS = [NoteMcpMapper];
const MCP_TOOLS = [
  NoteCreateTool,
  NoteUpdateTool,
  NoteDeleteTool,
  NoteFindByCriteriaTool,
];
// setup:end

// setup:if trpc
const TRPC_PROVIDERS = [NoteTrpcMapper, NoteRouter];
// setup:end

// Each transport has its own constants, so it can be removed alone.
@Module({
  imports: [...INFRASTRUCTURE_MODULES, ...CORE_MODULES],
  controllers: [
    ...REST_CONTROLLERS, // setup:if rest
    ...GRPC_CONTROLLERS, // setup:if grpc
  ],
  providers: [
    ...COMMAND_HANDLERS,
    ...QUERY_HANDLERS,
    ...APPLICATION_SERVICES,
    ...DOMAIN_BUILDERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...REST_PROVIDERS, // setup:if rest
    ...GRAPHQL_PROVIDERS, // setup:if graphql
    ...GRPC_PROVIDERS, // setup:if grpc
    ...MCP_PROVIDERS, // setup:if mcp
    ...MCP_TOOLS, // setup:if mcp
    ...TRPC_PROVIDERS, // setup:if trpc
  ],
})
export class NotesModule {}
