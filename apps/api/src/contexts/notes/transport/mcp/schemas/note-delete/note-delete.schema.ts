import { z } from "zod";

export const noteDeleteSchema = z.strictObject({
  id: z.string().describe("Id of the note"),
});
