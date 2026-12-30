import type {
  ICommandBus,
  IJobHandler,
  IJobRun,
} from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { QueueJob } from "@jsisques/nestjs-kit/jobs";
import { Inject, Injectable } from "@nestjs/common";
import { HeartbeatRecordCommand } from "@/contexts/heartbeat/application/commands/heartbeat-record/heartbeat-record.command";
import { HeartbeatAlreadyExistsException } from "@/contexts/heartbeat/domain/exceptions/heartbeat-already-exists/heartbeat-already-exists.exception";

/** The example of a scheduled task: a heartbeat every minute. */
@QueueJob({
  queue: "heartbeat-record",
  schedule: {
    pattern: "* * * * *",
    // Readiness fails when it has not been stored for this long.
    maxSilenceMs: 5 * 60 * 1_000,
  },
})
@Injectable()
export class HeartbeatRecordJob implements IJobHandler {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async run({ id }: IJobRun): Promise<void> {
    try {
      await this.commands.dispatch(new HeartbeatRecordCommand({ id }));
    } catch (error) {
      // The job was delivered again and its row is there: it is done.
      if (!(error instanceof HeartbeatAlreadyExistsException)) throw error;
    }
  }
}
