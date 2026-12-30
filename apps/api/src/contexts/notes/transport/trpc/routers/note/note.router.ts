import type {
  ICommandBus,
  IEventHandler,
  IQueryBus,
} from "@jsisques/ddd-kit/application";
import { FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import {
  toCriteria,
  UnauthenticatedException,
} from "@jsisques/ddd-kit/transport";
import {
  COMMAND_BUS,
  EventHandler,
  QUERY_BUS,
} from "@jsisques/nestjs-kit/cqrs";
import { requirePermissions, trpc } from "@jsisques/nestjs-kit/trpc";
import { Inject } from "@nestjs/common";
import { EventEmitter, on } from "node:events";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { RequestGrants } from "@/core/auth/request-grants";
import { DEFAULT_PAGE_SIZE } from "@/core/pagination/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/core/pagination/max-page-size.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import type { NoteTrpcResponseDto } from "@/contexts/notes/transport/trpc/dtos/note-trpc-response/note-trpc.response.dto";
import { NoteTrpcMapper } from "@/contexts/notes/transport/trpc/mappers/note-trpc/note-trpc.mapper";
import { noteCreateSchema } from "@/contexts/notes/transport/trpc/schemas/note-create/note-create.schema";
import { noteDeleteSchema } from "@/contexts/notes/transport/trpc/schemas/note-delete/note-delete.schema";
import { noteUpdateSchema } from "@/contexts/notes/transport/trpc/schemas/note-update/note-update.schema";
import { noteFindByCriteriaSchema } from "@/contexts/notes/transport/trpc/schemas/note-find-by-criteria/note-find-by-criteria.schema";

const CREATED = "created";

/** The procedures of `notes`. It also hears each note created, to send it on. */
@EventHandler(NoteCreatedEvent)
export class NoteRouter implements IEventHandler<NoteCreatedEvent> {
  // Each open subscription is a listener, and tRPC already limits them.
  private readonly events = new EventEmitter().setMaxListeners(0);

  private readonly options = {
    fields: new FilterFieldRegistry(NOTE_FILTER_FIELDS),
    defaultPageSize: DEFAULT_PAGE_SIZE,
    maxPageSize: MAX_PAGE_SIZE,
  };

  readonly router = trpc.router({
    // Before `.input()`, so only who may call it learns what is wrong with it.
    create: trpc.procedure
      .use(requirePermissions(NOTE_PERMISSIONS.write))
      .input(noteCreateSchema)
      .mutation(async ({ input }) =>
        this.mapper.toCreatedResponse(
          await this.commandBus.dispatch(new NoteCreateCommand(input)),
        ),
      ),
    update: trpc.procedure
      .use(requirePermissions(NOTE_PERMISSIONS.write))
      .input(noteUpdateSchema)
      .mutation(async ({ input }) =>
        this.mapper.toUpdatedResponse(
          await this.commandBus.dispatch(new NoteUpdateCommand(input)),
        ),
      ),
    delete: trpc.procedure
      .use(requirePermissions(NOTE_PERMISSIONS.write))
      .input(noteDeleteSchema)
      .mutation(async ({ input }) =>
        this.mapper.toDeletedResponse(
          await this.commandBus.dispatch(new NoteDeleteCommand(input)),
        ),
      ),
    findByCriteria: trpc.procedure
      .use(requirePermissions(NOTE_PERMISSIONS.read))
      .input(noteFindByCriteriaSchema)
      .query(async ({ input }) =>
        this.mapper.toPageResponse(
          await this.queryBus.ask(
            new NoteFindByCriteriaQuery({
              criteria: toCriteria(input, this.options),
            }),
          ),
        ),
      ),
    created: trpc.procedure
      .use(requirePermissions(NOTE_PERMISSIONS.read))
      .subscription(({ signal }) => this.created(signal, this.grants.expiry())),
  });

  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: NoteTrpcMapper,
    private readonly grants: RequestGrants,
  ) {}

  async handle(event: NoteCreatedEvent): Promise<void> {
    this.events.emit(CREATED, this.mapper.toEventResponse(event));
  }

  /** Each note created from now on, until the client leaves or its token expires. */
  private async *created(
    left: AbortSignal | undefined,
    expired: AbortSignal,
  ): AsyncGenerator<NoteTrpcResponseDto, void> {
    const signal = left ? AbortSignal.any([left, expired]) : expired;
    try {
      for await (const [note] of on(this.events, CREATED, { signal })) {
        yield note as NoteTrpcResponseDto;
      }
    } catch (error) {
      if (expired.aborted && !left?.aborted) {
        throw new UnauthenticatedException({ cause: error });
      }
      throw error;
    }
  }
}
