import { z } from "zod";

/** The shape of the input, as in REST; the domain owns the length rules. */
export const noteCreateSchema = z.object({
  title: z.string(),
  content: z.string(),
});
