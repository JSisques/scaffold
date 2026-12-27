import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import {
  type IHeartbeatBuilderFactory,
  HEARTBEAT_BUILDER_FACTORY_TOKEN,
} from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";
import {
  type IHeartbeatWriteRepository,
  HEARTBEAT_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/heartbeat/domain/repositories/heartbeat-write/heartbeat-write.repository";
import { HeartbeatRecordCommand } from "./heartbeat-record.command";
import type { IHeartbeatRecordResult } from "./heartbeat-record.result";

@CommandHandler(HeartbeatRecordCommand)
export class HeartbeatRecordHandler implements ICommandHandler<HeartbeatRecordCommand> {
  constructor(
    @Inject(HEARTBEAT_WRITE_REPOSITORY_TOKEN)
    private readonly heartbeats: IHeartbeatWriteRepository,
    @Inject(HEARTBEAT_BUILDER_FACTORY_TOKEN)
    private readonly builders: IHeartbeatBuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    heartbeatId,
  }: HeartbeatRecordCommand): Promise<IHeartbeatRecordResult> {
    // A run delivered again finds what it wrote.
    if (!(await this.heartbeats.findById(heartbeatId))) {
      await this.heartbeats.save(
        this.builders
          .create()
          .withId(heartbeatId)
          .withRecordedAt(new DateValueObject(this.clock.now()))
          .build(),
      );
    }
    return { id: heartbeatId.value };
  }
}
