import { FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import {
  type IListOptions,
  useListState,
} from "@jsisques/react-kit/list-state";
import { createQueryKeys, usePaginatedQuery } from "@jsisques/react-kit/query";
import {
  findNotes,
  NOTE_QUERY_RESOURCE,
} from "@/contexts/notes/api/rest/note/note.rest";
import { useDependencies } from "@/core/dependencies/dependencies";
import { useListUrl } from "@/shared/hooks/use-list-url/use-list-url.hook";

// What the API accepts. It gives 20 notes by default and 100 at most.
const listOptions: IListOptions = {
  fields: new FilterFieldRegistry({ title: ["contains"], createdAt: [] }),
  defaultPageSize: 20,
  maxPageSize: 100,
};

export function useNoteList() {
  const dependencies = useDependencies();
  const list = useListState(useListUrl(), listOptions);
  const query = usePaginatedQuery({
    queryKey: createQueryKeys(NOTE_QUERY_RESOURCE).list(list.criteria),
    queryFn: ({ signal }) => findNotes(dependencies, list.criteria, signal),
  });

  return { list, query };
}
