import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import type { INoteUpdateResult } from "@/contexts/notes/application/commands/note-update/note-update.result";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { noteUpdateSchema } from "@/contexts/notes/transport/mcp/schemas/note-update/note-update.schema";

@RequirePermissions(NOTE_PERMISSIONS.write)
@McpTool()
export class NoteUpdateTool implements IMcpTool<INoteUpdateResult> {
  readonly name = "note-update";
  readonly description =
    "Changes the title or the content of a note and returns its id";
  readonly inputSchema = z.toJSONSchema(noteUpdateSchema) as { type: "object" };

  constructor(private readonly mapper: NoteMcpMapper) {}

  async createMessage(input: unknown): Promise<NoteUpdateCommand> {
    return new NoteUpdateCommand(await validateInput(noteUpdateSchema, input));
  }

  serializeResult(result: INoteUpdateResult): string {
    return JSON.stringify(this.mapper.toUpdatedResponse(result));
  }
}
