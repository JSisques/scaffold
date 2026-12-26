import type { Meta } from "@storybook/react-vite";
import { ThemeToggle } from "./theme-toggle.component";

export default { component: ThemeToggle } satisfies Meta<typeof ThemeToggle>;

export function Default() {
  return <ThemeToggle />;
}
