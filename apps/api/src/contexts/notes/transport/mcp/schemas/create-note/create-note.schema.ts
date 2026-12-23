import { z } from "zod";

export const createNoteSchema = z.strictObject({
  title: z.string().describe("1 to 120 characters"),
  content: z.string().describe("Up to 10000 characters"),
});
