import { currentHandledMessage } from "@jsisques/ddd-kit/application";
import type {
  ICommandBus,
  IEventBus,
  IExecutionContext,
  IQueryBus,
} from "@jsisques/ddd-kit/application";
import { Command, Query, runWithMessage } from "@jsisques/ddd-kit/application";
import { DomainEvent, generateEventMetadata } from "@jsisques/ddd-kit/domain";
import {
  CommandHandler,
  EventsHandler,
  QueryHandler,
  type ICommandHandler,
  type IEventHandler,
  type IQueryHandler,
} from "@nestjs/cqrs";
import { Test, type TestingModule } from "@nestjs/testing";
import { BusesModule } from "./buses.module";
import { COMMAND_BUS } from "./command-bus.constants";
import { EVENT_BUS } from "./event-bus.constants";
import { QUERY_BUS } from "./query-bus.constants";

class Ping extends Command<string> {}
class Ask extends Query<string> {}

class Pinged extends DomainEvent {
  static readonly EVENT_NAME = "PINGED";

  constructor() {
    super(
      generateEventMetadata({
        occurredAt: new Date(0),
        aggregateId: "a",
        aggregateType: "Ping",
        aggregateVersion: 1,
        correlationId: "recorded-correlation",
        causationId: "recorded-causation",
      }),
    );
  }
}

const seen: unknown[] = [];

@CommandHandler(Ping)
class PingHandler implements ICommandHandler<Ping, string> {
  async execute(): Promise<string> {
    await Promise.resolve();
    seen.push(currentHandledMessage());
    return "pong";
  }
}

@QueryHandler(Ask)
class AskHandler implements IQueryHandler<Ask, string> {
  async execute(): Promise<string> {
    await Promise.resolve();
    seen.push(currentHandledMessage());
    return "answer";
  }
}

@EventsHandler(Pinged)
class PingedHandler implements IEventHandler<Pinged> {
  handle(): void {
    seen.push(currentHandledMessage());
  }
}

const context: IExecutionContext = {
  correlationId: "correlation",
  causationId: "cause",
  userId: "user",
  tenantId: "tenant",
};

describe("buses", () => {
  let app: TestingModule;
  let commands: ICommandBus;
  let queries: IQueryBus;
  let events: IEventBus;

  beforeAll(async () => {
    app = await Test.createTestingModule({
      imports: [BusesModule],
      providers: [PingHandler, AskHandler, PingedHandler],
    }).compile();
    await app.init();
    commands = app.get(COMMAND_BUS);
    queries = app.get(QUERY_BUS);
    events = app.get(EVENT_BUS);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    seen.length = 0;
  });

  describe.each([
    ["dispatch", "pong", () => new Ping()],
    ["ask", "answer", () => new Ask()],
  ] as const)("%s", (method, result, create) => {
    const send = (explicit?: IExecutionContext) => {
      const message = create();
      const promise =
        method === "dispatch"
          ? commands.dispatch(message as Ping, explicit)
          : queries.ask(message as Ask, explicit);
      return { message, promise };
    };

    it("handles the message with the explicit context", async () => {
      const { message, promise } = send(context);

      await expect(promise).resolves.toBe(result);
      expect(seen).toEqual([{ context, messageId: message.id }]);
    });

    it("inherits the context of the message being handled", async () => {
      let id = "";
      await runWithMessage({ context, messageId: "parent" }, async () => {
        const { message, promise } = send();
        id = message.id;
        await promise;
      });

      expect(seen).toEqual([
        { context: { ...context, causationId: "parent" }, messageId: id },
      ]);
    });

    it("starts a fresh context otherwise", async () => {
      const { message, promise } = send();
      await promise;

      expect(seen).toEqual([
        {
          context: {
            correlationId: expect.stringMatching(/^[0-9a-f-]{36}$/),
            causationId: null,
            userId: null,
            tenantId: null,
          },
          messageId: message.id,
        },
      ]);
    });
  });

  describe("publish", () => {
    it("stamps the events with the handled message", async () => {
      const event = new Pinged();

      await runWithMessage({ context, messageId: "command" }, () =>
        events.publish([event]),
      );

      expect(event.correlationId).toBe("correlation");
      expect(event.causationId).toBe("command");
      expect(seen).toEqual([
        {
          context: { ...context, causationId: "command" },
          messageId: event.eventId,
        },
      ]);
    });

    it("keeps the recorded causation when the context has no message", async () => {
      const event = new Pinged();

      await runWithMessage({ context, messageId: null }, () =>
        events.publish([event]),
      );

      expect(event.correlationId).toBe("correlation");
      expect(event.causationId).toBe("recorded-causation");
    });

    it("leaves the events as recorded with no handled message", async () => {
      const event = new Pinged();

      await events.publish([event]);

      expect(event.correlationId).toBe("recorded-correlation");
      expect(event.causationId).toBe("recorded-causation");
      expect(seen).toEqual([
        {
          context: {
            correlationId: "recorded-correlation",
            causationId: "recorded-causation",
            userId: null,
            tenantId: null,
          },
          messageId: event.eventId,
        },
      ]);
    });
  });
});
