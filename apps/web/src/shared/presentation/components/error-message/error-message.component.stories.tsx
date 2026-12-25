import type { Meta } from "@storybook/react-vite";
import { ErrorMessage } from "./error-message.component";

export default { component: ErrorMessage } satisfies Meta<typeof ErrorMessage>;

export function Default() {
  return <ErrorMessage error={new Error("Any error")} onRetry={() => {}} />;
}
