import type { ILogger, LogLevel } from "@jsisques/ddd-kit/application";

export class ConsoleLogger implements ILogger {
  log(
    level: LogLevel,
    message: string,
    fields?: Readonly<Record<string, unknown>>,
  ): void {
    console[level](message, ...(fields ? [fields] : []));
  }
}
