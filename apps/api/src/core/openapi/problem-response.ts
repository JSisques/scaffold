import { STATUS_CODES } from "node:http";
import { getSchemaPath } from "@nestjs/swagger";
import { ProblemDetails } from "./problem-details";

/** How the document describes an error. */
export function problemResponse(status: number) {
  return {
    status,
    description: STATUS_CODES[status] ?? "",
    content: {
      "application/problem+json": {
        schema: { $ref: getSchemaPath(ProblemDetails) },
      },
    },
  };
}
