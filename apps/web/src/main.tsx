import { createRootErrorHandlers } from "@jsisques/react-kit/errors";
import { createHttpClient } from "@jsisques/react-kit/http";
import { createQueryClient } from "@jsisques/react-kit/query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app";
import { NoteCreateHandler } from "@/contexts/notes/application/commands/note-create/note-create.handler";
import { NoteFindByCriteriaHandler } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.handler";
import { NoteRestMapper } from "@/contexts/notes/infrastructure/api/rest/mappers/note-rest/note-rest.mapper";
import { NoteReadRestRepository } from "@/contexts/notes/infrastructure/api/rest/repositories/note-read-rest/note-read-rest.repository";
import { NoteWriteRestRepository } from "@/contexts/notes/infrastructure/api/rest/repositories/note-write-rest/note-write-rest.repository";
import { ConsoleLogger } from "@/core/logger/console-logger";
import "@/core/i18n/i18n";
import "./styles.css";

const logger = new ConsoleLogger();
const http = createHttpClient({ baseUrl: "/api" });
const dependencies = {
  logger,
  notes: {
    findByCriteria: new NoteFindByCriteriaHandler(
      new NoteReadRestRepository(http, new NoteRestMapper()),
    ),
    create: new NoteCreateHandler(new NoteWriteRestRepository(http)),
  },
};
const queryClient = createQueryClient();

createRoot(
  document.getElementById("root")!,
  createRootErrorHandlers(logger),
).render(
  <StrictMode>
    <App dependencies={dependencies} queryClient={queryClient} />
  </StrictMode>,
);
