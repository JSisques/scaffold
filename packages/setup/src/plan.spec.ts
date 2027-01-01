import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hasOf } from "./parts.ts";
import { copyService, removeVariables } from "./plan.ts";

describe("removeVariables", () => {
  const keptBy = { REDIS_URL: "redis", GRPC_PORT: "grpc", OTHER: "grpc" };
  const content = `# The database.
DATABASE_URL=a

# The jobs.
REDIS_URL=b

PORT=1
# GRPC_PORT=2
`;

  it("removes the variables that are gone, with the comment of their block", () => {
    assert.equal(
      removeVariables(content, hasOf(new Set()), keptBy),
      "# The database.\nDATABASE_URL=a\n\nPORT=1\n",
    );
  });

  it("changes nothing else", () => {
    assert.equal(
      removeVariables(content, hasOf(new Set(["worker", "grpc"])), keptBy),
      content,
    );
  });
});

describe("copyService", () => {
  it("copies the service with its volume", () => {
    const from = `services:
  other:
    image: a
  postgres:
    image: b
    volumes:
      - postgres-data:/data

    # A comment.
    ports: []

  last:
    image: c
volumes:
  postgres-data:
`;

    assert.equal(
      copyService(from, "services:\n  redis:\n    image: d\n", "postgres"),
      `services:
  postgres:
    image: b
    volumes:
      - postgres-data:/data

    # A comment.
    ports: []

  redis:
    image: d
volumes:
  postgres-data:
`,
    );
  });
});
