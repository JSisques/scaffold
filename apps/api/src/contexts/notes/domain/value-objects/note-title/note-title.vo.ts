import { StringValueObject } from "@jsisques/ddd-kit/domain";

export interface INoteTitleProps {
  value: string;
}

export class NoteTitle extends StringValueObject {
  declare protected readonly brand: typeof NoteTitle;

  constructor(props: INoteTitleProps) {
    super(props.value, { minLength: 1, maxLength: 120 });
  }
}
