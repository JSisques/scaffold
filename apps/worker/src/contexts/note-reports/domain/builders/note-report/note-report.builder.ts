import {
  Builder,
  type DateValueObject,
  type NumberValueObject,
} from "@jsisques/ddd-kit/domain";
import { NoteReportAggregate } from "@/contexts/note-reports/domain/aggregates/note-report/note-report.aggregate";
import type { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";

/** Builds new and stored reports. */
export class NoteReportBuilder extends Builder<NoteReportAggregate> {
  private id?: NoteReportIdValueObject;
  private noteCount?: NumberValueObject;
  private requestedAt?: DateValueObject;
  private createdAt?: DateValueObject;
  private version?: number;

  withId(id: NoteReportIdValueObject): this {
    this.id = id;
    return this;
  }

  withNoteCount(noteCount: NumberValueObject): this {
    this.noteCount = noteCount;
    return this;
  }

  withRequestedAt(requestedAt: DateValueObject): this {
    this.requestedAt = requestedAt;
    return this;
  }

  withCreatedAt(createdAt: DateValueObject): this {
    this.createdAt = createdAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): NoteReportAggregate {
    this.validate();
    return new NoteReportAggregate({
      id: this.id!,
      noteCount: this.noteCount!,
      requestedAt: this.requestedAt!,
      createdAt: this.createdAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return {
      id: this.id,
      noteCount: this.noteCount,
      requestedAt: this.requestedAt,
      createdAt: this.createdAt,
    };
  }
}
