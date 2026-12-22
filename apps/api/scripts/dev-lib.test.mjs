import assert from "node:assert/strict";
import { test } from "node:test";
import { exitCodeFor, isFreshBuild } from "./dev-lib.mjs";

test("exitCodeFor keeps numeric exit codes", () => {
  assert.equal(exitCodeFor(0), 0);
  assert.equal(exitCodeFor(2), 2);
});

test("exitCodeFor treats a signal exit (null code) as failure", () => {
  assert.equal(exitCodeFor(null), 1);
});

test("isFreshBuild rejects a missing build", () => {
  assert.equal(isFreshBuild(null, 1000), false);
});

test("isFreshBuild rejects a build older than the runner start", () => {
  assert.equal(isFreshBuild(999, 1000), false);
});

test("isFreshBuild accepts a build produced after the runner start", () => {
  assert.equal(isFreshBuild(1000, 1000), true);
  assert.equal(isFreshBuild(2000, 1000), true);
});
