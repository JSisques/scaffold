import {
  Criteria,
  FilterFieldRegistry,
  type PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { parseCriteria, validateInput } from "@jsisques/ddd-kit/transport";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { DEFAULT_PAGE_SIZE } from "@/contexts/notes/application/constants/default-page-size/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/contexts/notes/application/constants/max-page-size/max-page-size.constants";
import { NOTE_FIELD_TYPES } from "@/contexts/notes/application/constants/note-field-types/note-field-types.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { noteFindByCriteriaSchema } from "@/contexts/notes/transport/mcp/schemas/note-find-by-criteria/note-find-by-criteria.schema";

type NoteFindByCriteriaArguments = z.infer<typeof noteFindByCriteriaSchema>;

function pageParams({
  sorts = [],
  pagination = {},
}: NoteFindByCriteriaArguments): URLSearchParams {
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

@McpTool()
export class NoteFindByCriteriaTool implements IMcpTool<
  PaginatedResult<NoteViewModel>
> {
  readonly name = "note-find-by-criteria";
  readonly description = "Finds notes, paginated (20 by default, 100 at most)";
  readonly inputSchema = z.toJSONSchema(noteFindByCriteriaSchema) as {
    type: "object";
  };

  private readonly fields = new FilterFieldRegistry(NOTE_FILTER_FIELDS);

  constructor(private readonly mapper: NoteMcpMapper) {}

  async createMessage(input: unknown): Promise<NoteFindByCriteriaQuery> {
    const args = await validateInput(noteFindByCriteriaSchema, input);
    return new NoteFindByCriteriaQuery({ criteria: this.toCriteria(args) });
  }

  serializeResult(result: PaginatedResult<NoteViewModel>): string {
    return JSON.stringify(this.mapper.toPageResponse(result));
  }

  /** Reads the arguments as the query parameters `parseCriteria` checks. */
  private toCriteria(args: NoteFindByCriteriaArguments): Criteria {
    const options = {
      fields: this.fields,
      fieldTypes: NOTE_FIELD_TYPES,
      defaultPageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
    };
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
    const { sorts, pagination } = parseCriteria(pageParams(args), options);
    return new Criteria({ filters, sorts, pagination });
  }
}
