import { z } from "zod";

/** The job that the api enqueues and the worker runs. */
export const NOTE_REPORT_JOB = {
  // The worker that takes it: its name.
  prefix: "worker",
  queue: "note-report",
  name: "note-report",
  schema: z.object({ requestedAt: z.iso.datetime() }),
} as const;

export type NoteReportJobData = z.infer<typeof NOTE_REPORT_JOB.schema>;
