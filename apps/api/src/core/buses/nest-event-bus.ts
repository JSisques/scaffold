import {
  currentHandledMessage,
  inheritedExecutionContext,
  runWithMessage,
  type IEventBus,
  type IHandledMessage,
} from "@jsisques/ddd-kit/application";
import type { DomainEvent } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";

/**
 * The kit's `IEventBus` port over the `@nestjs/cqrs` bus. Unlike the kit's
 * in-memory bus, `publish` does not wait for the handlers: Nest runs them on
 * its own stream and reports what they throw.
 */
@Injectable()
export class NestEventBus implements IEventBus {
  constructor(private readonly eventBus: EventBus) {}

  async publish(events: readonly DomainEvent[]): Promise<void> {
    const handled = currentHandledMessage();
    const publisher = inheritedExecutionContext();

    for (const event of events) {
      if (handled !== undefined) {
        stamp(event, handled);
      }
      const context = {
        correlationId: event.correlationId,
        causationId: event.causationId,
        userId: publisher?.userId ?? null,
        tenantId: publisher?.tenantId ?? null,
      };
      // Nest subscribes its handlers synchronously, so they inherit this.
      await runWithMessage({ context, messageId: event.eventId }, async () => {
        await this.eventBus.publish(event);
      });
    }
  }
}

// The same rewrite as the kit's `stampEventEnvelopes`, which it does not export.
function stamp(event: DomainEvent, handled: IHandledMessage): void {
  const envelope = event as {
    correlationId: string;
    causationId: string | null;
  };
  envelope.correlationId = handled.context.correlationId;
  if (handled.messageId !== null) {
    envelope.causationId = handled.messageId;
  }
}
