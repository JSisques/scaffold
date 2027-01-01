// The routers that tRPC serves. Its clients import the type `AppRouter`,
// the only export of this package.
import type { TrpcRouterOf } from "@jsisques/nestjs-kit/trpc";
import { NoteRouter } from "./contexts/notes/transport/trpc/routers/note/note.router";

export const APP_ROUTER = {
  notes: NoteRouter, // setup:if notes
};

export type AppRouter = TrpcRouterOf<typeof APP_ROUTER>;
