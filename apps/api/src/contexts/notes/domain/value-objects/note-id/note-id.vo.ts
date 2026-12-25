import { generateUuidV7, UuidValueObject } from "@jsisques/ddd-kit/domain";

export class NoteId extends UuidValueObject {
  declare protected readonly brand: typeof NoteId;

  constructor(value: string) {
    super(value);
  }

  static generate(): NoteId {
    return new NoteId(generateUuidV7());
  }
}
