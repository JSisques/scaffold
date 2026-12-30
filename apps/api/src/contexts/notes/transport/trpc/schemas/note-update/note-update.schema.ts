import { z } from "zod";

/** A field left out does not change; the domain owns the length rules. */
export const noteUpdateSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  content: z.string().optional(),
});
