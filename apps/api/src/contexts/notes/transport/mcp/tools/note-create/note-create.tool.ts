import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { noteCreateSchema } from "@/contexts/notes/transport/mcp/schemas/note-create/note-create.schema";

@RequirePermissions(NOTE_PERMISSIONS.write)
@McpTool()
export class NoteCreateTool implements IMcpTool<INoteCreateResult> {
  readonly name = "note-create";
  readonly description = "Creates a note and returns its id";
  readonly inputSchema = z.toJSONSchema(noteCreateSchema) as { type: "object" };

  constructor(private readonly mapper: NoteMcpMapper) {}

  async createMessage(input: unknown): Promise<NoteCreateCommand> {
    return new NoteCreateCommand(await validateInput(noteCreateSchema, input));
  }

  serializeResult(result: INoteCreateResult): string {
    return JSON.stringify(this.mapper.toCreatedResponse(result));
  }
}
