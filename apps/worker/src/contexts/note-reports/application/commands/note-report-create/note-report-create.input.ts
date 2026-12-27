export interface INoteReportCreateInput {
  /** The id of the job that asks for it. */
  id: string;
  /** ISO 8601. */
  requestedAt: string;
}
