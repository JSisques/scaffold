import { UuidValueObject } from "@jsisques/ddd-kit/domain";

/** It comes from the run that records the heartbeat, so nothing generates one. */
export class HeartbeatIdValueObject extends UuidValueObject {
  declare protected readonly brand: typeof HeartbeatIdValueObject;

  constructor(value: string) {
    super(value);
  }
}
