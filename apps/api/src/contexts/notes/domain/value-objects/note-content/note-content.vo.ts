import { StringValueObject } from "@jsisques/ddd-kit/domain";

export interface INoteContentProps {
  value: string;
}

export class NoteContent extends StringValueObject {
  declare protected readonly brand: typeof NoteContent;

  constructor(props: INoteContentProps) {
    super(props.value, { maxLength: 10_000 });
  }
}
