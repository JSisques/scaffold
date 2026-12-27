import { createRootErrorHandlers } from "@jsisques/react-kit/errors";
import { createQueryClient } from "@jsisques/react-kit/query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app";
import { ConsoleLogger } from "@/core/logger/console-logger";
// Applies the theme even if no component reads it.
import "@/core/theme/theme";
import "@/i18n";
import "./styles.css";

const logger = new ConsoleLogger();
const dependencies = { logger };
const queryClient = createQueryClient();

createRoot(
  document.getElementById("root")!,
  createRootErrorHandlers(logger),
).render(
  <StrictMode>
    <App dependencies={dependencies} queryClient={queryClient} />
  </StrictMode>,
);
