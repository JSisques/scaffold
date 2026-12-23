import type {
  Command,
  CommandResult,
  ICommandBus,
  IExecutionContext,
} from "@jsisques/ddd-kit/application";
import { Injectable } from "@nestjs/common";
import { CommandBus } from "@nestjs/cqrs";
import { runMessage } from "./run-message";

/** The kit's `ICommandBus` port over the `@nestjs/cqrs` bus. */
@Injectable()
export class NestCommandBus implements ICommandBus {
  constructor(private readonly commandBus: CommandBus) {}

  dispatch<TCommand extends Command<unknown>>(
    command: TCommand,
    context?: IExecutionContext,
  ): Promise<CommandResult<TCommand>> {
    return runMessage(command.id, context, () =>
      this.commandBus.execute(command),
    );
  }
}
