import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { CreateNoteCommand } from "../../../../application/commands/create-note/create-note.command";
import type { ICreateNoteResult } from "../../../../application/commands/create-note/create-note.result";
import { createNoteSchema } from "../../schemas/create-note/create-note.schema";

@McpTool()
export class CreateNoteTool implements IMcpTool<ICreateNoteResult> {
  readonly name = "create-note";
  readonly description = "Creates a note and returns its id";
  readonly inputSchema = z.toJSONSchema(createNoteSchema) as { type: "object" };

  async createMessage(input: unknown): Promise<CreateNoteCommand> {
    return new CreateNoteCommand(await validateInput(createNoteSchema, input));
  }
}
