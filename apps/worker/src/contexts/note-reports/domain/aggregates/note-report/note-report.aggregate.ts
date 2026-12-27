import {
  AggregateRoot,
  type DateValueObject,
  type NumberValueObject,
} from "@jsisques/ddd-kit/domain";
import type { INoteReportPrimitives } from "@/contexts/note-reports/domain/primitives/note-report/note-report.primitives";
import type { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";

export interface INoteReportProps {
  id: NoteReportIdValueObject;
  noteCount: NumberValueObject;
  requestedAt: DateValueObject;
  createdAt: DateValueObject;
  version?: number;
}

export class NoteReportAggregate extends AggregateRoot<NoteReportIdValueObject> {
  readonly noteCount: NumberValueObject;
  readonly requestedAt: DateValueObject;
  readonly createdAt: DateValueObject;

  /** Only `NoteReportBuilder` calls it. */
  constructor(props: INoteReportProps) {
    super(props.id, props.version);
    this.noteCount = props.noteCount;
    this.requestedAt = props.requestedAt;
    this.createdAt = props.createdAt;
  }

  toPrimitives(): INoteReportPrimitives {
    return {
      id: this.id.value,
      noteCount: this.noteCount.value,
      requestedAt: this.requestedAt.toPrimitives(),
      createdAt: this.createdAt.toPrimitives(),
    };
  }
}
