import { z } from "zod";

export const noteDeleteSchema = z.object({
  id: z.string(),
});
