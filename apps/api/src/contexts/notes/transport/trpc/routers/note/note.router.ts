import type {
  ICommandBus,
  IEventHandler,
  IQueryBus,
} from "@jsisques/ddd-kit/application";
import { FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import { toCriteria } from "@jsisques/ddd-kit/transport";
import {
  COMMAND_BUS,
  EventHandler,
  QUERY_BUS,
} from "@jsisques/nestjs-kit/cqrs";
import { trpc } from "@jsisques/nestjs-kit/trpc";
import { Inject } from "@nestjs/common";
import { EventEmitter, on } from "node:events";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { DEFAULT_PAGE_SIZE } from "@/contexts/notes/application/constants/default-page-size/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/contexts/notes/application/constants/max-page-size/max-page-size.constants";
import { NOTE_FIELD_TYPES } from "@/contexts/notes/application/constants/note-field-types/note-field-types.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import type { NoteTrpcResponseDto } from "@/contexts/notes/transport/trpc/dtos/note-trpc-response/note-trpc.response.dto";
import { NoteTrpcMapper } from "@/contexts/notes/transport/trpc/mappers/note-trpc/note-trpc.mapper";
import { noteCreateSchema } from "@/contexts/notes/transport/trpc/schemas/note-create/note-create.schema";
import { noteFindByCriteriaSchema } from "@/contexts/notes/transport/trpc/schemas/note-find-by-criteria/note-find-by-criteria.schema";

const CREATED = "created";

/** The procedures of `notes`. It also hears each note created, to send it on. */
@EventHandler(NoteCreatedEvent)
export class NoteRouter implements IEventHandler<NoteCreatedEvent> {
  // Each open subscription is a listener, and tRPC already limits them.
  private readonly events = new EventEmitter().setMaxListeners(0);

  private readonly options = {
    fields: new FilterFieldRegistry(NOTE_FILTER_FIELDS),
    fieldTypes: NOTE_FIELD_TYPES,
    defaultPageSize: DEFAULT_PAGE_SIZE,
    maxPageSize: MAX_PAGE_SIZE,
  };

  readonly router = trpc.router({
    create: trpc.procedure
      .input(noteCreateSchema)
      .mutation(async ({ input }) =>
        this.mapper.toCreatedResponse(
          await this.commandBus.dispatch(new NoteCreateCommand(input)),
        ),
      ),
    findByCriteria: trpc.procedure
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
    created: trpc.procedure.subscription(({ signal }) => this.created(signal)),
  });

  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: NoteTrpcMapper,
  ) {}

  async handle(event: NoteCreatedEvent): Promise<void> {
    this.events.emit(CREATED, this.mapper.toEventResponse(event));
  }

  /** Each note created from now on, until the client leaves. */
  private async *created(
    signal: AbortSignal | undefined,
  ): AsyncGenerator<NoteTrpcResponseDto, void> {
    for await (const [note] of on(this.events, CREATED, { signal })) {
      yield note as NoteTrpcResponseDto;
    }
  }
}
