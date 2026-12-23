import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";
import { CreateNoteCommand } from "../../../../application/commands/create-note/create-note.command";
import { createNoteSchema } from "../../schemas/create-note/create-note.schema";

@Injectable()
export class CreateNoteTool implements OnModuleInit {
  constructor(private readonly registry: McpToolRegistry) {}

  onModuleInit(): void {
    this.registry.register({
      name: "create-note",
      description: "Creates a note and returns its id",
      inputSchema: z.toJSONSchema(createNoteSchema) as { type: "object" },
      createMessage: async (input) =>
        new CreateNoteCommand(await validateInput(createNoteSchema, input)),
    });
  }
}
