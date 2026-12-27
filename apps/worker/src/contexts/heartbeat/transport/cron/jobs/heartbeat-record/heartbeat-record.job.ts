import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Inject, Injectable } from "@nestjs/common";
import { HeartbeatRecordCommand } from "@/contexts/heartbeat/application/commands/heartbeat-record/heartbeat-record.command";
import { HeartbeatAlreadyExistsException } from "@/contexts/heartbeat/domain/exceptions/heartbeat-already-exists/heartbeat-already-exists.exception";
import type { IQueueJob, IQueueJobRun } from "@/core/queue/queue-job";
import { QueueJob } from "@/core/queue/queue-job.decorator";

/** The example of a scheduled task: a heartbeat every minute. */
@QueueJob({ queue: "heartbeat-record", schedule: { pattern: "* * * * *" } })
@Injectable()
export class HeartbeatRecordJob implements IQueueJob {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async run({ id }: IQueueJobRun): Promise<void> {
    try {
      await this.commands.dispatch(new HeartbeatRecordCommand({ id }));
    } catch (error) {
      // The job was delivered again and its row is there: it is done.
      if (!(error instanceof HeartbeatAlreadyExistsException)) throw error;
    }
  }
}
