import { Criteria } from "@jsisques/ddd-kit/domain";
import { criteriaToQueryString } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import type { IDependencies } from "@/core/dependencies/dependencies";

interface IFakeNotes {
  /** Gets the criteria as a query string, whatever the client. */
  readonly find?: (query: string, signal?: AbortSignal) => Promise<unknown>;
  readonly create?: (note: unknown) => Promise<unknown>;
}

type ITrpcClient = NonNullable<IDependencies["trpc"]>;

/**
 * The notes of the api for the specs and the stories of `notes`. It fakes both
 * clients, so they pass with the one that the hooks import.
 */
export function fakeNoteClients({
  find = async () => ({ items: [], total: 0, page: 1, pageSize: 20 }),
  create = async () => ({ id: "1" }),
}: IFakeNotes): Pick<IDependencies, "http" | "trpc"> {
  return {
    // REST
    http: {
      get: (url: string, options: { signal?: AbortSignal }) =>
        find(url.slice(url.indexOf("?") + 1), options.signal),
      post: (_url: string, options: { body: unknown }) => create(options.body),
    } as unknown as IHttpClient,
    // tRPC
    trpc: {
      notes: {
        findByCriteria: {
          query: (input: object, options: { signal?: AbortSignal }) =>
            find(
              criteriaToQueryString(new Criteria(input as never)),
              options.signal,
            ),
        },
        create: { mutate: create },
      },
    } as unknown as ITrpcClient,
  };
}
