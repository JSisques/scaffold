import { z } from "zod";

/**
 * What `notes` promises to other contexts and applications when a note is
 * created. A change that breaks it needs a new version.
 */
export const noteCreatedContract = {
  name: "note.created",
  version: 1,
  payload: z.object({
    noteId: z.uuid(),
    title: z.string(),
    createdAt: z.iso.datetime(),
  }),
};

export type NoteCreatedPayload = z.infer<typeof noteCreatedContract.payload>;
