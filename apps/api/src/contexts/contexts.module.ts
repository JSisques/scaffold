import { Module } from "@nestjs/common";
import { ActivityModule } from "./activity/activity.module";
import { NoteReportsModule } from "./note-reports/note-reports.module";
import { NotesModule } from "./notes/notes.module";

const CONTEXT_MODULES = [
  // Example context
  NotesModule,
  // Example context that listens to `notes`
  ActivityModule,
  // Jobs
  NoteReportsModule,
];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
