import { z } from "zod";

export const signInRequestSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});
