import { Module, type Type } from "@nestjs/common";
import { ActivityModule } from "./activity/activity.module";
import { NoteReportsModule } from "./note-reports/note-reports.module";
import { NotesModule } from "./notes/notes.module";

const CONTEXT_MODULES: Type[] = [
  // setup:if notes
  // Example context
  NotesModule,
  // setup:end
  // setup:if events&notes
  // Example context that listens to `notes`
  ActivityModule,
  // setup:end
  NoteReportsModule, // setup:if jobs
];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
