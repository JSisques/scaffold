import { describe, expect, it } from "vitest";
import { resolveTracesEndpoint } from "./traces-endpoint";

describe("resolveTracesEndpoint", () => {
  it.each([undefined, "", "   "])("has no endpoint when it is %j", (value) => {
    expect(resolveTracesEndpoint(value)).toBeUndefined();
  });

  it.each([
    "http://localhost:4318",
    "https://otlp.example/base",
    " http://localhost:4318\n",
  ])("reads %j", (value) => {
    expect(resolveTracesEndpoint(value)).toBe(value.trim());
  });

  it.each(["localhost:4318", "s3cret", "grpc://user:s3cret@otlp.example:4317"])(
    "rejects %j without echoing it",
    (value) => {
      expect(() => resolveTracesEndpoint(value)).toThrow(
        /^Invalid OTEL_EXPORTER_OTLP_ENDPOINT: expected an http:\/\/ or https:\/\/ URL$/,
      );
    },
  );
});
