import { StringValueObject } from "@jsisques/ddd-kit/domain";

export class NoteTitleValueObject extends StringValueObject {
  static readonly MAX_LENGTH = 120;

  declare protected readonly brand: typeof NoteTitleValueObject;

  constructor(value: string) {
    super(value, {
      minLength: 1,
      maxLength: NoteTitleValueObject.MAX_LENGTH,
      // PostgreSQL does not store NUL characters.
      pattern: /^[^\0]*$/,
    });
  }
}
