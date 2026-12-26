import type { Meta } from "@storybook/react-vite";
import { LanguageSelect } from "./language-select.component";

export default { component: LanguageSelect } satisfies Meta<
  typeof LanguageSelect
>;

export function Default() {
  return <LanguageSelect />;
}
