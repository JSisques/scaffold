import { DateValueObject, NumberValueObject } from "@jsisques/ddd-kit/domain";
import type { IPersistenceMapper } from "@jsisques/ddd-kit/infrastructure";
import type { InferEntity } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import type { NoteReportAggregate } from "@/contexts/note-reports/domain/aggregates/note-report/note-report.aggregate";
import {
  type INoteReportBuilderFactory,
  NOTE_REPORT_BUILDER_FACTORY_TOKEN,
} from "@/contexts/note-reports/domain/builders/note-report/note-report-builder.factory";
import { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";
import type { NoteReportEntity } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/entities/note-report/note-report.entity";

type NoteReportRecord = InferEntity<typeof NoteReportEntity>;

@Injectable()
export class NoteReportMapper implements IPersistenceMapper<
  NoteReportAggregate,
  NoteReportRecord
> {
  constructor(
    @Inject(NOTE_REPORT_BUILDER_FACTORY_TOKEN)
    private readonly builders: INoteReportBuilderFactory,
  ) {}

  toDomain(record: NoteReportRecord): NoteReportAggregate {
    return this.builders
      .create()
      .withId(new NoteReportIdValueObject(record.id))
      .withNoteCount(new NumberValueObject(record.noteCount))
      .withRequestedAt(new DateValueObject(record.requestedAt))
      .withCreatedAt(new DateValueObject(record.createdAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(report: NoteReportAggregate): NoteReportRecord {
    return {
      id: report.id.value,
      noteCount: report.noteCount.value,
      requestedAt: report.requestedAt.value,
      createdAt: report.createdAt.value,
      version: report.version,
    };
  }
}
