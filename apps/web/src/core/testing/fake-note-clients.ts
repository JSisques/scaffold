import { Criteria } from "@jsisques/ddd-kit/domain";
import { criteriaToQueryString } from "@jsisques/ddd-kit/presentation";
import type {
  IGraphQLRequestOptions,
  IHttpClient,
} from "@jsisques/react-kit/http";
import type { IDependencies } from "@/core/dependencies/dependencies";

interface IFakeNotes {
  /** Gets the criteria as a query string, whatever the client. */
  readonly find?: (query: string, signal?: AbortSignal) => Promise<unknown>;
  readonly create?: (note: unknown) => Promise<unknown>;
  readonly update?: (note: unknown) => Promise<unknown>;
  /** Deletes a note. */
  readonly remove?: (note: unknown) => Promise<unknown>;
}

// setup:if web-trpc
type ITrpcClient = NonNullable<IDependencies["trpc"]>;
// setup:end

/**
 * The notes of the api for the specs and the stories of `notes`. It fakes each
 * client, so they pass with the one that the hooks import.
 */
export function fakeNoteClients({
  find = async () => ({ items: [], total: 0, page: 1, pageSize: 20 }),
  create = async () => ({ id: "1" }),
  update = async () => ({ id: "1" }),
  remove = async () => ({ id: "1" }),
}: IFakeNotes): Omit<IDependencies, "logger" | "session"> {
  return {
    // setup:if web-rest
    http: {
      get: (url: string, options: { signal?: AbortSignal }) =>
        find(url.slice(url.indexOf("?") + 1), options.signal),
      post: (_url: string, options: { body: unknown }) => create(options.body),
      patch: (url: string, options: { body: object }) =>
        update({ id: url.slice(url.lastIndexOf("/") + 1), ...options.body }),
      delete: (url: string) =>
        remove({ id: url.slice(url.lastIndexOf("/") + 1) }),
    } as unknown as IHttpClient,
    // setup:end
    // setup:if web-trpc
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
        update: { mutate: update },
        delete: { mutate: remove },
      },
    } as unknown as ITrpcClient,
    // setup:end
    // setup:if web-graphql
    graphql: {
      graphql: async (
        document: string,
        { variables, signal }: IGraphQLRequestOptions,
      ) => {
        const input = variables?.["input"];
        if (document.includes("createNote(")) {
          return { createNote: await create(input) };
        }
        if (document.includes("updateNote(")) {
          return { updateNote: await update(input) };
        }
        if (document.includes("deleteNote(")) {
          return { deleteNote: await remove(input) };
        }
        return {
          notes: await find(
            criteriaToQueryString(
              new Criteria(variables?.["criteria"] as never),
            ),
            signal,
          ),
        };
      },
    } as unknown as IHttpClient,
    // setup:end
  };
}
