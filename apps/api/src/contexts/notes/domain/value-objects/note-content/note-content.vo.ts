import { StringValueObject } from "@jsisques/ddd-kit/domain";
import { NOTE_CONTENT_MAX_LENGTH } from "@/contexts/notes/domain/constants/note-content-max-length/note-content-max-length.constants";

export interface INoteContentProps {
  value: string;
}

export class NoteContent extends StringValueObject {
  declare protected readonly brand: typeof NoteContent;

  constructor(props: INoteContentProps) {
    super(props.value, { maxLength: NOTE_CONTENT_MAX_LENGTH });
  }
}
