import { startTracing } from "./start-tracing";

/**
 * The SDK starts when this file is imported, which has to be before `http` and
 * `pg`: see `main.ts`.
 */
export class TracingSdk {
  static readonly instance = startTracing();
}
