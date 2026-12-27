import { DomainException } from "@jsisques/ddd-kit/domain";

export interface INoteReportAlreadyExistsProps {
  id: string;
}

export class NoteReportAlreadyExistsException extends DomainException {
  constructor(props: INoteReportAlreadyExistsProps) {
    super(
      "NOTE_REPORT_ALREADY_EXISTS",
      `Note report ${props.id} already exists`,
    );
  }
}
