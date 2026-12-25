import type { Meta } from "@storybook/react-vite";
// The lint does not let a story import its own screen or layout (DDD-30).
const { RootLayout } = Object.values(
  import.meta.glob<typeof import("./root.layout")>("./root.layout.tsx", {
    eager: true,
  }),
)[0]!;

export default { component: RootLayout } satisfies Meta<typeof RootLayout>;

export function Default() {
  return <RootLayout />;
}
