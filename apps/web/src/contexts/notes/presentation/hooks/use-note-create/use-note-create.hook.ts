import { createQueryKeys } from "@jsisques/react-kit/query";
import { useMutation } from "@tanstack/react-query";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import type { INoteCreateInput } from "@/contexts/notes/application/commands/note-create/note-create.input";
import { NOTE_QUERY_RESOURCE } from "@/contexts/notes/application/constants/note-query-resource/note-query-resource.constants";
import { useDependencies } from "@/core/dependencies/dependencies";

export function useNoteCreate() {
  const { notes } = useDependencies();

  return useMutation({
    mutationFn: async (input: INoteCreateInput) =>
      notes.create.execute(new NoteCreateCommand(input)),
    meta: { invalidates: [createQueryKeys(NOTE_QUERY_RESOURCE).all] },
  });
}
