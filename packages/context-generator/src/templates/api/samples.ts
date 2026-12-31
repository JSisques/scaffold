/**
 * The values that the generated tests use, taken from the type and the limits of
 * each field: two that it accepts and the ones that it refuses.
 */
import { INT32_MAX, INT32_MIN } from "../../input/validate.ts";
import type { IField } from "../../model/model.ts";

export type Value = string | number | boolean;

export interface IInvalid {
  /** The value as code. */
  code: string;
  /** Whether it can be sent as JSON, to reach the value object. */
  wire: boolean;
  /** Whether it also goes through the scalar of GraphQL, such as `Int`. */
  graphql: boolean;
}

export interface ISample {
  a: Value;
  b: Value;
  invalid: IInvalid[];
}

/** A value as code: a long text is written as a repetition. */
export function literal(value: Value | null): string {
  const text = JSON.stringify(value).replaceAll("\\u0000", "\\0");
  if (typeof value !== "string" || value.length <= 10) return text;
  if (value !== value.charAt(0).repeat(value.length)) return text;
  const char = JSON.stringify(value.charAt(0)).replaceAll("\\u0000", "\\0");
  return `${char}.repeat(${value.length})`;
}

const wire = (value: Value, graphql = true): IInvalid => ({
  code: literal(value),
  wire: true,
  graphql,
});

const unit = (code: string): IInvalid => ({
  code,
  wire: false,
  graphql: false,
});

const isInt32 = (value: number) =>
  Number.isInteger(value) && value >= INT32_MIN && value <= INT32_MAX;

export function sampleOf({ type, min, max }: IField): ISample {
  switch (type) {
    case "string": {
      const length = Math.min(Math.max(3, min ?? 0), max ?? Infinity);
      const invalid = [
        ...(min !== undefined && min > 0 ? ["a".repeat(min - 1)] : []),
        ...(max === undefined ? [] : ["a".repeat(max + 1)]),
        "\0".repeat(length),
      ];
      return {
        a: "a".repeat(length),
        b: "b".repeat(length),
        invalid: invalid.map((value) => wire(value)),
      };
    }
    case "integer": {
      const low = min ?? INT32_MIN;
      const high = max ?? INT32_MAX;
      const a = min ?? (max === undefined ? 1 : Math.max(low, max - 1));
      return {
        a,
        b: a < high ? a + 1 : a,
        invalid: [a + 0.5, low - 1, high + 1].map((value) =>
          wire(value, isInt32(value)),
        ),
      };
    }
    case "number": {
      const a = min ?? (max === undefined ? 1.5 : max - 1);
      const b = max === undefined ? a + 1 : min === undefined ? max : max;
      const outside = [
        ...(min === undefined || min - 1 >= min ? [] : [min - 1]),
        ...(max === undefined || max + 1 <= max ? [] : [max + 1]),
      ];
      return {
        a,
        b,
        invalid: [...outside.map((value) => wire(value)), unit("Number.NaN")],
      };
    }
    case "boolean":
      return { a: true, b: false, invalid: [unit('"true" as never')] };
    case "date":
      return {
        a: "2026-01-02T03:04:05.000Z",
        b: "2026-02-03T04:05:06.000Z",
        invalid: [
          "yesterday",
          "2026-01-02",
          "2026-02-30T00:00:00Z",
          "0000-01-01T00:00:00Z",
        ].map((value) => wire(value)),
      };
  }
}

/** The code of the problem of a value that the value object refuses. */
export const problemCode = ({ type }: IField) =>
  ({
    string: "INVALID_STRING",
    integer: "INVALID_NUMBER",
    number: "INVALID_NUMBER",
    boolean: "INVALID_BOOLEAN",
    date: "INVALID_DATE",
  })[type];
