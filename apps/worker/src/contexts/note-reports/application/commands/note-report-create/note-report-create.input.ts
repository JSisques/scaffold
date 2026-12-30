import type { INoteReportPrimitives } from "@/contexts/note-reports/domain/primitives/note-report/note-report.primitives";

/** `id` is the one of the job that asks for it; `requestedAt` is ISO 8601. */
export type INoteReportCreateInput = Pick<
  INoteReportPrimitives,
  "id" | "requestedAt"
>;
