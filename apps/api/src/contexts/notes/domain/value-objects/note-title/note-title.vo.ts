import { StringValueObject } from "@jsisques/ddd-kit/domain";

export class NoteTitle extends StringValueObject {
  static readonly MAX_LENGTH = 120;

  declare protected readonly brand: typeof NoteTitle;

  constructor(value: string) {
    super(value, { minLength: 1, maxLength: NoteTitle.MAX_LENGTH });
  }
}
