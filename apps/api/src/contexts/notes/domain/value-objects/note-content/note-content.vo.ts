import { StringValueObject } from "@jsisques/ddd-kit/domain";

export class NoteContent extends StringValueObject {
  static readonly MAX_LENGTH = 10_000;

  declare protected readonly brand: typeof NoteContent;

  constructor(value: string) {
    super(value, { maxLength: NoteContent.MAX_LENGTH });
  }
}
