import type { Meta } from "@storybook/react-vite";
import { RootLayout } from "./root.layout";

export default { component: RootLayout } satisfies Meta<typeof RootLayout>;

export function Default() {
  return <RootLayout />;
}
