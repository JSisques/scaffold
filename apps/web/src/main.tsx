import { createRootErrorHandlers } from "@jsisques/react-kit/errors";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app";
import { ConsoleLogger } from "@/core/logger/console-logger";
import { queryClient, session } from "@/core/session/session";
// Applies the theme even if no component reads it.
import "@/core/theme/theme";
import "@/i18n";
import "./styles.css";

const logger = new ConsoleLogger();
const dependencies = { logger, session };
// Before rendering: it takes the code of a sign in out of the URL.
void session.start();

createRoot(
  document.getElementById("root")!,
  createRootErrorHandlers(logger),
).render(
  <StrictMode>
    <App dependencies={dependencies} queryClient={queryClient} />
  </StrictMode>,
);
