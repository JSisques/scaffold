import { Inject, Injectable } from "@nestjs/common";
import { HeartbeatAlreadyExistsException } from "@/contexts/heartbeat/domain/exceptions/heartbeat-already-exists/heartbeat-already-exists.exception";
import {
  type IHeartbeatWriteRepository,
  HEARTBEAT_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/heartbeat/domain/repositories/heartbeat-write/heartbeat-write.repository";
import type { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";

@Injectable()
export class AssertHeartbeatNotExistsService {
  constructor(
    @Inject(HEARTBEAT_WRITE_REPOSITORY_TOKEN)
    private readonly heartbeats: IHeartbeatWriteRepository,
  ) {}

  async execute(id: HeartbeatIdValueObject): Promise<void> {
    if (await this.heartbeats.findById(id)) {
      throw new HeartbeatAlreadyExistsException({ id: id.value });
    }
  }
}
