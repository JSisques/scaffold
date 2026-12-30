import type {
  ICommandBus,
  IEventHandler,
  IQueryBus,
} from "@jsisques/ddd-kit/application";
import { FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import type { InMemoryEventBus } from "@jsisques/ddd-kit/infrastructure";
import {
  toCriteria,
  UnauthenticatedException,
} from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS, EVENT_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Controller, Inject, type OnModuleInit } from "@nestjs/common";
import { GrpcMethod } from "@nestjs/microservices";
import type {
  ICreateNoteRequest,
  ICreateNoteResponse,
  IDeleteNoteRequest,
  IDeleteNoteResponse,
  IFindNotesByCriteriaRequest,
  IFindNotesByCriteriaResponse,
  INote,
  IUpdateNoteRequest,
  IUpdateNoteResponse,
} from "@repo/contracts/notes";
import { fromEvent, map, merge, Observable, Subject } from "rxjs";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteGrpcMapper } from "@/contexts/notes/transport/grpc/mappers/note-grpc/note-grpc.mapper";
import { RequestGrants } from "@/core/auth/request-grants";
import { DEFAULT_PAGE_SIZE } from "@/core/pagination/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/core/pagination/max-page-size.constants";

/** The `NotesService` of `notes.v1`. It also hears each note created, to send it on. */
@Controller()
export class NoteGrpcController
  implements OnModuleInit, IEventHandler<NoteCreatedEvent>
{
  private readonly created = new Subject<INote>();

  private readonly options = {
    fields: new FilterFieldRegistry(NOTE_FILTER_FIELDS),
    defaultPageSize: DEFAULT_PAGE_SIZE,
    maxPageSize: MAX_PAGE_SIZE,
  };

  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    @Inject(EVENT_BUS) private readonly eventBus: InMemoryEventBus,
    private readonly mapper: NoteGrpcMapper,
    private readonly grants: RequestGrants,
  ) {}

  // `CqrsModule` only finds `@EventHandler` in providers, not in controllers.
  onModuleInit(): void {
    this.eventBus.subscribe(NoteCreatedEvent, this);
  }

  async handle(event: NoteCreatedEvent): Promise<void> {
    this.created.next(this.mapper.toEventResponse(event));
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @GrpcMethod("NotesService", "CreateNote")
  async create(request: ICreateNoteRequest): Promise<ICreateNoteResponse> {
    return this.mapper.toCreatedResponse(
      await this.commandBus.dispatch(new NoteCreateCommand(request)),
    );
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @GrpcMethod("NotesService", "UpdateNote")
  async update(request: IUpdateNoteRequest): Promise<IUpdateNoteResponse> {
    return this.mapper.toUpdatedResponse(
      await this.commandBus.dispatch(new NoteUpdateCommand(request)),
    );
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @GrpcMethod("NotesService", "DeleteNote")
  async delete(request: IDeleteNoteRequest): Promise<IDeleteNoteResponse> {
    return this.mapper.toDeletedResponse(
      await this.commandBus.dispatch(new NoteDeleteCommand(request)),
    );
  }

  @RequirePermissions(NOTE_PERMISSIONS.read)
  @GrpcMethod("NotesService", "FindNotesByCriteria")
  async find(
    request: IFindNotesByCriteriaRequest,
  ): Promise<IFindNotesByCriteriaResponse> {
    return this.mapper.toPageResponse(
      await this.queryBus.ask(
        new NoteFindByCriteriaQuery({
          criteria: toCriteria(
            this.mapper.toCriteriaInput(request),
            this.options,
          ),
        }),
      ),
    );
  }

  /** Each note created from now on, until the client leaves or its token expires. */
  @RequirePermissions(NOTE_PERMISSIONS.read)
  @GrpcMethod("NotesService", "WatchCreatedNotes")
  watch(): Observable<INote> {
    // The kit checks the token only when the stream opens.
    const expired = fromEvent(this.grants.expiry(), "abort").pipe(
      map(() => {
        throw new UnauthenticatedException();
      }),
    );
    return merge(this.created, expired);
  }
}
