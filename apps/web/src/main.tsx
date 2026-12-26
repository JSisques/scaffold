import { createRootErrorHandlers } from "@jsisques/react-kit/errors";
import { createHttpClient } from "@jsisques/react-kit/http";
import { createQueryClient } from "@jsisques/react-kit/query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app";
import { ConsoleLogger } from "@/core/logger/console-logger";
import "@/i18n";
import "./styles.css";

const logger = new ConsoleLogger();
const http = createHttpClient({ baseUrl: "/api" });
const dependencies = { logger, http };
const queryClient = createQueryClient();

createRoot(
  document.getElementById("root")!,
  createRootErrorHandlers(logger),
).render(
  <StrictMode>
    <App dependencies={dependencies} queryClient={queryClient} />
  </StrictMode>,
);
