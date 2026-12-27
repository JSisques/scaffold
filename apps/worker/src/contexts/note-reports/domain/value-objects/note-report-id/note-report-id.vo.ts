import { UuidValueObject } from "@jsisques/ddd-kit/domain";

/** It is the id of the job that asks for the report, so nothing generates one. */
export class NoteReportIdValueObject extends UuidValueObject {
  declare protected readonly brand: typeof NoteReportIdValueObject;

  constructor(value: string) {
    super(value);
  }
}
