import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { NoteReportBuilder } from "./note-report.builder";

export const NOTE_REPORT_BUILDER_FACTORY_TOKEN = Symbol(
  "NOTE_REPORT_BUILDER_FACTORY_TOKEN",
);

export type INoteReportBuilderFactory = IBuilderFactory<NoteReportBuilder>;

export class NoteReportBuilderFactory implements INoteReportBuilderFactory {
  create(): NoteReportBuilder {
    return new NoteReportBuilder();
  }
}
