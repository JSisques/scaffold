import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import type { INoteDeleteResult } from "@/contexts/notes/application/commands/note-delete/note-delete.result";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { noteDeleteSchema } from "@/contexts/notes/transport/mcp/schemas/note-delete/note-delete.schema";

@RequirePermissions(NOTE_PERMISSIONS.write)
@McpTool()
export class NoteDeleteTool implements IMcpTool<INoteDeleteResult> {
  readonly name = "note-delete";
  readonly description = "Deletes a note and returns its id";
  readonly inputSchema = z.toJSONSchema(noteDeleteSchema) as { type: "object" };

  constructor(private readonly mapper: NoteMcpMapper) {}

  async createMessage(input: unknown): Promise<NoteDeleteCommand> {
    return new NoteDeleteCommand(await validateInput(noteDeleteSchema, input));
  }

  serializeResult(result: INoteDeleteResult): string {
    return JSON.stringify(this.mapper.toDeletedResponse(result));
  }
}
