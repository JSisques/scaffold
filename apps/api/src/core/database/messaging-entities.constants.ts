import {
  DeadLetterMessageEntity,
  InboxMessageEntity,
  OutboxMessageEntity,
} from "@jsisques/nestjs-kit/mikro-orm";

/** The tables of messaging, for the app and for the migrations CLI. */
export const MESSAGING_ENTITIES = [
  OutboxMessageEntity,
  InboxMessageEntity,
  DeadLetterMessageEntity,
];
