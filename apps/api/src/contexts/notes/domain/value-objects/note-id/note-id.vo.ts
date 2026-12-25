import { generateUuidV7, UuidValueObject } from "@jsisques/ddd-kit/domain";

export class NoteIdValueObject extends UuidValueObject {
  declare protected readonly brand: typeof NoteIdValueObject;

  constructor(value: string) {
    super(value);
  }

  static generate(): NoteIdValueObject {
    return new NoteIdValueObject(generateUuidV7());
  }
}
