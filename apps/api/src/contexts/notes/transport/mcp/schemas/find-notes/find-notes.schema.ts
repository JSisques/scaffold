import { z } from "zod";

export const findNotesSchema = z.strictObject({
  filters: z
    .array(
      z.strictObject({
        field: z.enum(["title", "createdAt"]),
        operator: z.enum([
          "eq",
          "neq",
          "gt",
          "gte",
          "lt",
          "lte",
          "in",
          "contains",
        ]),
        value: z
          .union([z.string(), z.array(z.string()).min(1)])
          .describe("A list only with `in`; dates are ISO 8601"),
      }),
    )
    .optional(),
  sorts: z
    .array(
      z.strictObject({
        field: z.enum(["title", "createdAt"]),
        direction: z.enum(["asc", "desc"]),
      }),
    )
    .optional(),
  pagination: z
    .strictObject({
      page: z.int().optional(),
      pageSize: z.int().optional(),
    })
    .optional(),
});
