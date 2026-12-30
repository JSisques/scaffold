import {
  FILTER_OPERATORS_BY_TYPE,
  FilterFieldRegistry,
  type FilterFieldType,
} from "@jsisques/ddd-kit/domain";
import { QueryCriteria } from "@jsisques/nestjs-kit/http";
import { ApiQuery, type ApiQueryOptions } from "@nestjs/swagger";

interface IListCriteriaOptions {
  readonly fields: Readonly<Record<string, FilterFieldType>>;
  readonly defaultPageSize: number;
  readonly maxPageSize: number;
}

type Schema = Extract<ApiQueryOptions, { schema: unknown }>["schema"];

const VALUE_SCHEMA: Readonly<Record<FilterFieldType, Schema>> = {
  string: { type: "string" },
  number: { type: "number" },
  boolean: { type: "boolean" },
  date: {
    type: "string",
    description: "ISO 8601: a date, or a date and time with an offset",
  },
};

function describeQuery({
  fields,
  defaultPageSize,
  maxPageSize,
}: IListCriteriaOptions): ApiQueryOptions[] {
  const filters = Object.entries(fields).flatMap(([field, type]) =>
    FILTER_OPERATORS_BY_TYPE[type].map((operator) => ({
      name: `filter[${field}][${operator}]`,
      schema:
        operator === "in"
          ? { type: "array", items: VALUE_SCHEMA[type] }
          : VALUE_SCHEMA[type],
    })),
  );
  return [
    ...filters,
    {
      name: "sort",
      description: "Separated by commas. `-` sorts from the highest value.",
      style: "form" as const,
      explode: false,
      schema: {
        type: "array",
        items: {
          type: "string",
          enum: Object.keys(fields).flatMap((field) => [field, `-${field}`]),
        },
      },
    },
    { name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
    {
      name: "pageSize",
      schema: {
        type: "integer",
        minimum: 1,
        maximum: maxPageSize,
        default: defaultPageSize,
      },
    },
  ].map((parameter) => ({ ...parameter, required: false }) as ApiQueryOptions);
}

/** `QueryCriteria` that also describes its parameters in the OpenAPI document. */
export function ListCriteria(
  options: IListCriteriaOptions,
): ParameterDecorator {
  const read = QueryCriteria({
    ...options,
    fields: new FilterFieldRegistry(options.fields),
  });
  return (target, method, index) => {
    read(target, method, index);
    if (method === undefined) return;
    const descriptor = Object.getOwnPropertyDescriptor(target, method);
    if (descriptor === undefined) return;
    for (const parameter of describeQuery(options)) {
      ApiQuery(parameter)(target, method, descriptor);
    }
  };
}
