import { applyDecorators } from "@nestjs/common";
import { ApiResponse } from "@nestjs/swagger";
import { problemResponse } from "./problem-response";

/** The errors of an endpoint, besides 429 and 500, which all of them have. */
export function ApiProblems(...statuses: readonly number[]): MethodDecorator {
  return applyDecorators(
    ...statuses.map((status) => ApiResponse(problemResponse(status))),
  );
}
