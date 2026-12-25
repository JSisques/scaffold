import type { Preview } from "@storybook/react-vite";
import { TestProviders } from "../src/core/testing/test-providers";
import "../src/core/i18n/i18n";
import "../src/styles.css";

/** A story gives fake dependencies and a URL with its `parameters`. */
const preview: Preview = {
  decorators: [
    (Story, { id, parameters }) => (
      <TestProviders
        key={id}
        dependencies={parameters.dependencies}
        url={parameters.url}
      >
        <Story />
      </TestProviders>
    ),
  ],
};

export default preview;
