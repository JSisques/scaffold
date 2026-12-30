import { createQueryKeys } from "@jsisques/react-kit/query";
import { useMutation } from "@tanstack/react-query";
import {
  deleteNote,
  NOTE_QUERY_RESOURCE,
  type INoteDelete,
} from "@/contexts/notes/api/rest/note/note.rest";
import { useDependencies } from "@/core/dependencies/dependencies";

export function useNoteDelete() {
  const dependencies = useDependencies();

  return useMutation({
    mutationFn: (note: INoteDelete) => deleteNote(dependencies, note),
    meta: { invalidates: [createQueryKeys(NOTE_QUERY_RESOURCE).all] },
  });
}
