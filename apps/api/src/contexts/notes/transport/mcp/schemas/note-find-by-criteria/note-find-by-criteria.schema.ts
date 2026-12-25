import { FILTER_OPERATOR, SORT_DIRECTION } from "@jsisques/ddd-kit/domain";
import { z } from "zod";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";

export const noteFindByCriteriaSchema = z.strictObject({
  filters: z
    .array(
      z.strictObject({
        field: z.enum(Object.keys(NOTE_FILTER_FIELDS)),
        operator: z.enum(FILTER_OPERATOR),
        value: z
          .union([z.string(), z.array(z.string()).min(1)])
          .describe("A list only with `in`; dates are ISO 8601"),
      }),
    )
    .optional(),
  sorts: z
    .array(
      z.strictObject({
        field: z.enum(Object.keys(NOTE_FILTER_FIELDS)),
        direction: z.enum(SORT_DIRECTION),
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
