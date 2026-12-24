import { StringValueObject } from "@jsisques/ddd-kit/domain";
import { NOTE_TITLE_MAX_LENGTH } from "@/contexts/notes/domain/constants/note-title-max-length/note-title-max-length.constants";

export interface INoteTitleProps {
  value: string;
}

export class NoteTitle extends StringValueObject {
  declare protected readonly brand: typeof NoteTitle;

  constructor(props: INoteTitleProps) {
    super(props.value, { minLength: 1, maxLength: NOTE_TITLE_MAX_LENGTH });
  }
}
