import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import { noteCreateSchema } from "@/contexts/notes/transport/mcp/schemas/note-create/note-create.schema";

@McpTool()
export class NoteCreateTool implements IMcpTool<INoteCreateResult> {
  readonly name = "note-create";
  readonly description = "Creates a note and returns its id";
  readonly inputSchema = z.toJSONSchema(noteCreateSchema) as { type: "object" };

  async createMessage(input: unknown): Promise<NoteCreateCommand> {
    return new NoteCreateCommand(await validateInput(noteCreateSchema, input));
  }
}
