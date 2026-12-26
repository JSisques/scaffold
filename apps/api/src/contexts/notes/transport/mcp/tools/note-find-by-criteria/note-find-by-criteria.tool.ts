import {
  FilterFieldRegistry,
  type PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { toCriteria, validateInput } from "@jsisques/ddd-kit/transport";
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

@McpTool()
export class NoteFindByCriteriaTool implements IMcpTool<
  PaginatedResult<NoteViewModel>
> {
  readonly name = "note-find-by-criteria";
  readonly description = "Finds notes, paginated (20 by default, 100 at most)";
  readonly inputSchema = z.toJSONSchema(noteFindByCriteriaSchema) as {
    type: "object";
  };

  private readonly options = {
    fields: new FilterFieldRegistry(NOTE_FILTER_FIELDS),
    fieldTypes: NOTE_FIELD_TYPES,
    defaultPageSize: DEFAULT_PAGE_SIZE,
    maxPageSize: MAX_PAGE_SIZE,
  };

  constructor(private readonly mapper: NoteMcpMapper) {}

  async createMessage(input: unknown): Promise<NoteFindByCriteriaQuery> {
    const args = await validateInput(noteFindByCriteriaSchema, input);
    return new NoteFindByCriteriaQuery({
      criteria: toCriteria(args, this.options),
    });
  }

  serializeResult(result: PaginatedResult<NoteViewModel>): string {
    return JSON.stringify(this.mapper.toPageResponse(result));
  }
}
