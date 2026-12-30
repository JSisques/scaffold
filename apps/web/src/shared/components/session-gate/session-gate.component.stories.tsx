import type { Meta } from "@storybook/react-vite";
import { fakeSession } from "@/core/testing/fake-session";
import { SessionGate } from "./session-gate.component";

export default {
  component: SessionGate,
  parameters: {
    dependencies: { session: fakeSession({ status: "signed-out" }) },
  },
} satisfies Meta<typeof SessionGate>;

export function SignedOut() {
  return (
    <SessionGate>
      <p>The app</p>
    </SessionGate>
  );
}

export function Restoring() {
  return (
    <SessionGate>
      <p>The app</p>
    </SessionGate>
  );
}

Restoring.parameters = {
  dependencies: { session: fakeSession({ status: "restoring" }) },
};
