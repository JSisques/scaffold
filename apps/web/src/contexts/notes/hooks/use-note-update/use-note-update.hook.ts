import { createQueryKeys } from "@jsisques/react-kit/query";
import { useMutation } from "@tanstack/react-query";
import {
  updateNote,
  NOTE_QUERY_RESOURCE,
  type INoteUpdate,
} from "@/contexts/notes/api/rest/note/note.rest";
import { useDependencies } from "@/core/dependencies/dependencies";

export function useNoteUpdate() {
  const dependencies = useDependencies();

  return useMutation({
    mutationFn: (note: INoteUpdate) => updateNote(dependencies, note),
    meta: { invalidates: [createQueryKeys(NOTE_QUERY_RESOURCE).all] },
  });
}
