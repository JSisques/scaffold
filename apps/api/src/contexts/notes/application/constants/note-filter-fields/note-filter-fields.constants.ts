import type { FilterOperator } from "@jsisques/ddd-kit/domain";

/** The fields a caller may filter and sort on, with their operators. */
export const NOTE_FILTER_FIELDS: Readonly<
  Record<string, readonly FilterOperator[]>
> = {
  title: ["eq", "neq", "in", "contains"],
  createdAt: ["eq", "neq", "gt", "gte", "lt", "lte"],
};
