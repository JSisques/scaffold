import { generateUuidV7, UuidValueObject } from "@jsisques/ddd-kit/domain";

export interface INoteIdProps {
  value: string;
}

export class NoteId extends UuidValueObject {
  declare protected readonly brand: typeof NoteId;

  constructor(props: INoteIdProps) {
    super(props.value);
  }

  static generate(): NoteId {
    return new NoteId({ value: generateUuidV7() });
  }
}
