import { UuidValueObject } from "@jsisques/ddd-kit/domain";

/** It comes from the event that the activity records, so nothing generates one. */
export class ActivityIdValueObject extends UuidValueObject {
  declare protected readonly brand: typeof ActivityIdValueObject;

  constructor(value: string) {
    super(value);
  }
}
