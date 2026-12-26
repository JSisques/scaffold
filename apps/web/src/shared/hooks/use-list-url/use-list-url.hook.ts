import type { IListUrl } from "@jsisques/react-kit/list-state";
import { useLocation, useNavigate } from "react-router";

export function useListUrl(): IListUrl {
  const { search } = useLocation();
  const navigate = useNavigate();

  return {
    queryString: search,
    setQueryString: (queryString, { replace }) =>
      void navigate({ search: queryString }, { replace }),
  };
}
