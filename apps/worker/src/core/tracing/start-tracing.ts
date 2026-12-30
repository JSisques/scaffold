import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace";
import { resolveTracesEndpoint } from "@/core/config/traces-endpoint";
import { WORKER_NAME } from "@/core/worker/worker-name.constants";
import { maskSqlValues } from "./mask-sql-values";
import { StatusMessageRemover } from "./status-message-remover";

/** Starts the OpenTelemetry SDK, or nothing without an endpoint. */
export function startTracing(): NodeSDK | undefined {
  const endpoint = resolveTracesEndpoint(
    process.env["OTEL_EXPORTER_OTLP_ENDPOINT"],
  );
  if (!endpoint) {
    return undefined;
  }
  const sdk = new NodeSDK({
    serviceName: WORKER_NAME,
    spanProcessors: [
      new StatusMessageRemover(),
      new BatchSpanProcessor({
        exporter: new OTLPTraceExporter({
          url: `${endpoint.replace(/\/$/, "")}/v1/traces`,
          // With its 10 seconds, Docker would kill the app before it stops if
          // nothing answers.
          timeoutMillis: 3_000,
        }),
      }),
    ],
    // Only traces: by default the SDK also sends metrics and logs.
    metricReaders: [],
    logRecordProcessors: [],
    // Not HTTP: the only requests that the worker answers are the health checks.
    instrumentations: [
      new PgInstrumentation({
        requireParentSpan: true,
        requestHook: (span, { query }) => {
          span.setAttribute("db.query.text", maskSqlValues(query.text));
        },
      }),
    ],
  });
  sdk.start();
  return sdk;
}
