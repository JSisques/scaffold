export const NOTE_REPORT_QUEUE_PORT_TOKEN = Symbol(
  "NOTE_REPORT_QUEUE_PORT_TOKEN",
);

export interface INoteReportQueuePort {
  /** Fails when it cannot confirm that the report was asked for. */
  enqueue(report: { id: string; requestedAt: Date }): Promise<void>;
}
