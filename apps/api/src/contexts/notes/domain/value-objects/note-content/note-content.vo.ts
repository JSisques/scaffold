import { StringValueObject } from "@jsisques/ddd-kit/domain";

export class NoteContentValueObject extends StringValueObject {
  static readonly MAX_LENGTH = 10_000;

  declare protected readonly brand: typeof NoteContentValueObject;

  constructor(value: string) {
    super(value, { maxLength: NoteContentValueObject.MAX_LENGTH });
  }
}
