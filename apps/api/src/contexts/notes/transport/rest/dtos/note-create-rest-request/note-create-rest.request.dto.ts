import { z } from "zod";

/** The shape of the body; the domain owns the length rules. */
export const noteCreateRestRequestSchema = z.object({
  title: z.string(),
  content: z.string(),
});
