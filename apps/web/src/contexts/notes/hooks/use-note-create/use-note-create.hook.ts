import { createQueryKeys } from "@jsisques/react-kit/query";
import { useMutation } from "@tanstack/react-query";
import {
  createNote,
  NOTE_QUERY_RESOURCE,
  type INewNote,
} from "@/contexts/notes/api/rest/note/note.rest";
import { useDependencies } from "@/core/dependencies/dependencies";

export function useNoteCreate() {
  const dependencies = useDependencies();

  return useMutation({
    mutationFn: (note: INewNote) => createNote(dependencies, note),
    meta: { invalidates: [createQueryKeys(NOTE_QUERY_RESOURCE).all] },
  });
}
