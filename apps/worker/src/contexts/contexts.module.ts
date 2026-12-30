import { Module } from "@nestjs/common";
import { HeartbeatModule } from "./heartbeat/heartbeat.module";
import { NoteReportsModule } from "./note-reports/note-reports.module";

const CONTEXT_MODULES = [
  // Example context
  HeartbeatModule,
  // Jobs of the api
  NoteReportsModule,
];

@Module({
  imports: [...CONTEXT_MODULES],
})
export class ContextsModule {}
