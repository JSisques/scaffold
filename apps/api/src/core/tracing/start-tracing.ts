import { GrpcInstrumentation } from "@opentelemetry/instrumentation-grpc";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { resolveTracesEndpoint } from "@/core/config/traces-endpoint";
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
  // setup:if grpc
  // grpc-js is loaded by an `import`, which only a loader hook sees.
  register(
    "@opentelemetry/instrumentation/hook.mjs",
    pathToFileURL(__filename),
    { data: { include: ["@grpc/grpc-js"] } },
  );
  // setup:end
  const sdk = new NodeSDK({
    serviceName: "api",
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
    instrumentations: [
      new GrpcInstrumentation(), // setup:if grpc
      new HttpInstrumentation({
        // It has the filters of the lists and other data.
        startIncomingSpanHook: () => ({ "url.query": undefined }),
      }),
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
