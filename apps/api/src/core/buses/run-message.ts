import {
  inheritedExecutionContext,
  runWithMessage,
  type IExecutionContext,
} from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";

/**
 * Runs the handler of a message as the kit's in-memory buses do: with the
 * explicit context, else the inherited one, else a fresh one.
 */
export async function runMessage<T>(
  messageId: string,
  explicit: IExecutionContext | undefined,
  handle: () => Promise<T>,
): Promise<T> {
  const context = explicit ??
    inheritedExecutionContext() ?? {
      correlationId: generateUuidV7(),
      causationId: null,
      userId: null,
      tenantId: null,
    };
  return runWithMessage({ context, messageId }, handle);
}
