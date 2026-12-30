import { DomainException } from "@jsisques/ddd-kit/domain";

export interface INoteNotFoundProps {
  id: string;
}

export class NoteNotFoundException extends DomainException {
  constructor(props: INoteNotFoundProps) {
    super("NOTE_NOT_FOUND", `Note ${props.id} does not exist`);
  }
}
