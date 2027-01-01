import { Module, type Type } from "@nestjs/common";
import { HeartbeatModule } from "./heartbeat/heartbeat.module";
import { NoteReportsModule } from "./note-reports/note-reports.module";

const CONTEXT_MODULES: Type[] = [
  // setup:if heartbeat
  // Example context
  HeartbeatModule,
  // setup:end
  NoteReportsModule, // setup:if jobs
];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
