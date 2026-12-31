/** Where each name of the libraries and the core of the web app comes from. */
import type { ISymbol, SymbolTable } from "../../output/imports.ts";
import type { IWebContext } from "./context.ts";

const from = (
  module: string,
  values: string,
  types: string = "",
): Record<string, ISymbol> =>
  Object.fromEntries(
    [
      [values, false],
      [types, true],
    ].flatMap(([names, type]) =>
      (names as string)
        .split(/\s+/)
        .filter(Boolean)
        .map((name) => [name, { module, type: type as boolean }]),
    ),
  );

const CORE = "apps/web/src/core";

const LIBRARIES: SymbolTable = {
  ...from("@jsisques/ddd-kit/domain", "Criteria FilterFieldRegistry"),
  ...from(
    "@jsisques/ddd-kit/presentation",
    "criteriaToQueryString ProblemDetailsError toPageViewModel",
  ),
  ...from("@jsisques/react-kit/forms", "setServerErrors"),
  ...from("@jsisques/react-kit/http", "", "IGraphQLRequestOptions IHttpClient"),
  ...from("@jsisques/react-kit/i18n", "translateError translateIssues"),
  ...from(
    "@jsisques/react-kit/list-state",
    "useListState useTextFilter",
    "IListOptions",
  ),
  ...from("@jsisques/react-kit/query", "createQueryKeys usePaginatedQuery"),
  ...from(
    "@jsisques/ui-kit",
    `AlertDialog AlertDialogClose AlertDialogContent AlertDialogDescription
    AlertDialogTitle AlertDialogTrigger Button Checkbox DataTable Dialog
    DialogContent DialogTitle DialogTrigger Empty Field Input Select Textarea`,
    "IDataTableProps",
  ),
  ...from("@repo/api", "", "AppRouter"),
  ...from("@storybook/react-vite", "", "Meta"),
  ...from("@tanstack/react-query", "useMutation useQueryClient"),
  ...from(
    "@testing-library/react",
    "act fireEvent render renderHook screen waitFor",
  ),
  userEvent: {
    module: "@testing-library/user-event",
    type: false,
    default: true,
  },
  ...from("@trpc/server", "", "inferRouterInputs inferRouterOutputs"),
  ...from("react", "createElement useState", "FormEvent ReactNode"),
  ...from("react-hook-form", "useForm"),
  ...from("react-i18next", "useTranslation"),
  ...from("vitest", "afterEach describe expect it vi"),
  ...from(
    `${CORE}/dependencies/dependencies`,
    "useDependencies",
    "IDependencies",
  ),
  ...from(`${CORE}/dependencies/graphql-client`, "graphqlClient"),
  ...from(`${CORE}/dependencies/http-client`, "httpClient"),
  ...from(`${CORE}/dependencies/trpc-client`, "trpcClient"),
  ...from(`${CORE}/testing/test-providers`, "TestProviders"),
  ...from(
    "apps/web/src/shared/hooks/use-list-url/use-list-url.hook",
    "useListUrl",
  ),
};

/** The libraries, and the types that the api of the context writes. */
export function webSymbols({ entity }: IWebContext): SymbolTable {
  const E = entity.pascal;
  return {
    ...LIBRARIES,
    ...from(
      `${CORE}/api/api.types`,
      "",
      `${E}ControllerCreateV1Payload ${E}ControllerUpdateV1Payload
      ${E}CreatedRestResponseDto ${E}PageRestResponseDto ${E}RestResponseDto
      ${E}UpdatedRestResponseDto`,
    ),
    ...from(
      `${CORE}/api/graphql.types`,
      "",
      [
        "FindByCriteriaQuery",
        "CreateMutation",
        "UpdateMutation",
        "DeleteMutation",
      ]
        .flatMap((name) => [`I${E}${name}`, `I${E}${name}Variables`])
        .join(" "),
    ),
  };
}

export const E2E_SYMBOLS: SymbolTable = {
  ...from("node:crypto", "randomUUID"),
  ...from("@playwright/test", "expect test", "Page"),
  ...from("./session.js", "signIn"),
};
