import { Criteria, FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { parseCriteria, validateInput } from "@jsisques/ddd-kit/transport";
import { Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";
import { DEFAULT_PAGE_SIZE } from "../../../../application/constants/default-page-size/default-page-size.constants";
import { NOTE_FIELD_TYPES } from "../../../../application/constants/note-field-types/note-field-types.constants";
import { NOTE_FILTER_FIELDS } from "../../../../application/constants/note-filter-fields/note-filter-fields.constants";
import { FindNotesQuery } from "../../../../application/queries/find-notes/find-notes.query";
import { findNotesSchema } from "../../schemas/find-notes/find-notes.schema";

type FindNotesArguments = z.infer<typeof findNotesSchema>;

function pageParams({
  sorts = [],
  pagination = {},
}: FindNotesArguments): URLSearchParams {
  const params = new URLSearchParams();
  if (sorts.length > 0) {
    const sort = sorts.map(
      ({ field, direction }) => (direction === "desc" ? "-" : "") + field,
    );
    params.set("sort", sort.join(","));
  }
  for (const [name, number] of Object.entries(pagination)) {
    params.set(name, String(number));
  }
  return params;
}

@Injectable()
export class FindNotesTool implements OnModuleInit {
  private readonly fields = new FilterFieldRegistry(NOTE_FILTER_FIELDS);

  constructor(private readonly registry: McpToolRegistry) {}

  onModuleInit(): void {
    this.registry.register({
      name: "find-notes",
      description: "Finds notes, paginated (20 by default, 100 at most)",
      inputSchema: z.toJSONSchema(findNotesSchema) as { type: "object" },
      createMessage: async (input) => {
        const args = await validateInput(findNotesSchema, input);
        return new FindNotesQuery({ criteria: this.toCriteria(args) });
      },
    });
  }

  /** Reads the arguments as the query parameters `parseCriteria` checks. */
  private toCriteria(args: FindNotesArguments): Criteria {
    const options = { fields: this.fields, fieldTypes: NOTE_FIELD_TYPES };
    // One at a time: a repeated parameter would merge two filters into one.
    const filters = (args.filters ?? []).flatMap(
      ({ field, operator, value }) =>
        parseCriteria(
          new URLSearchParams(
            [value]
              .flat()
              .map((item) => [`filter[${field}][${operator}]`, item]),
          ),
          options,
        ).filters,
    );
    const { sorts, pagination } = parseCriteria(pageParams(args), {
      ...options,
      defaultPageSize: DEFAULT_PAGE_SIZE,
    });
    return new Criteria({ filters, sorts, pagination });
  }
}
