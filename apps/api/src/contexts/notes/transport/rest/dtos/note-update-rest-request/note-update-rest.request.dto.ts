import { z } from "zod";

/** A field left out does not change; the domain owns the length rules. */
export const noteUpdateRestRequestSchema = z.object({
  title: z.string().optional(),
  content: z.string().optional(),
});
