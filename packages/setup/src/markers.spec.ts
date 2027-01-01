import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyMarkers } from "./markers.ts";
import { hasOf, type Part } from "./parts.ts";

const apply = (content: string, parts: Part[], keep = false) =>
  applyMarkers(content, hasOf(new Set(parts)), { keep, path: "file" });

describe("applyMarkers", () => {
  it("keeps or removes a block, in the comments of each language", () => {
    for (const [start, end] of [
      ["// setup:if mcp", "// setup:end"],
      ["  # setup:if mcp", "  # setup:end"],
      ["<!-- setup:if mcp -->", "<!-- setup:end -->"],
      ["{/* setup:if mcp */}", "{/* setup:end */}"],
    ]) {
      const content = `a\n${start}\nb\n${end}\nc`;
      assert.equal(apply(content, ["mcp"]), "a\nb\nc");
      assert.equal(apply(content, []), "a\nc");
    }
  });

  it("keeps or removes one line", () => {
    const content = "a\nb, // setup:if mcp\n| c <!-- setup:if rest --> |";

    assert.equal(apply(content, ["mcp", "rest"]), "a\nb,\n| c |");
    assert.equal(apply(content, []), "a");
  });

  it("keeps or removes a part of a line of Markdown", () => {
    const content =
      "REST<!-- setup:if mcp -->, MCP<!-- setup:end --><!-- setup:if trpc --> and tRPC<!-- setup:end -->.";

    assert.equal(apply(content, ["mcp"]), "REST, MCP.");
    assert.equal(apply(content, ["trpc"]), "REST and tRPC.");
  });

  it("reads a block inside another", () => {
    const content =
      "# setup:if api\na\n# setup:if web\nb\n# setup:end\nc\n# setup:end\nd";

    assert.equal(apply(content, ["api", "web"]), "a\nb\nc\nd");
    assert.equal(apply(content, ["api"]), "a\nc\nd");
    assert.equal(apply(content, ["web"]), "d");
  });

  it("combines parts: & goes before |", () => {
    const content = "a // setup:if api&web|worker";

    assert.equal(apply(content, ["api"]), "");
    assert.equal(apply(content, ["api", "web"]), "a");
    assert.equal(apply(content, ["worker"]), "a");
  });

  it("leaves the marks of what stays for another run", () => {
    const content =
      "// setup:if mcp\na\n// setup:end\n// setup:if rest\nb\n// setup:end\nc // setup:if mcp";

    assert.equal(
      apply(content, ["mcp"], true),
      "// setup:if mcp\na\n// setup:end\nc // setup:if mcp",
    );
  });

  it("refuses a mark that is wrong, and says where", () => {
    for (const [content, message] of [
      ["a\n// setup:if nope\n// setup:end", /Unknown part "nope"/],
      ["a\n// setup:if mcp\nb", /file: a setup:if has no end/],
      ["a\n// setup:end", /file:2: setup:end without a setup:if/],
      ["a // setup:if !mcp", /file:1: a mark that is not understood/],
      ["a setup:if mcp", /file:1: a mark that is not understood/],
    ] as const) {
      assert.throws(() => apply(content, ["mcp"]), { message });
    }
  });
});
