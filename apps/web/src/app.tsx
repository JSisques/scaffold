import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router";
import {
  DependenciesProvider,
  type IDependencies,
} from "@/core/dependencies/dependencies";
import { NoteListScreen } from "@/contexts/notes/presentation/screens/note-list/note-list.screen";
import { RootLayout } from "@/shared/presentation/layouts/root/root.layout";

export interface IAppProps {
  readonly dependencies: IDependencies;
  readonly queryClient: QueryClient;
}

export function App({ dependencies, queryClient }: IAppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <DependenciesProvider value={dependencies}>
        <BrowserRouter>
          <Routes>
            <Route element={<RootLayout />}>
              <Route index element={<NoteListScreen />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DependenciesProvider>
    </QueryClientProvider>
  );
}
