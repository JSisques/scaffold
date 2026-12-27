/**
 * Maps a child process exit code to the exit code of the dev runner.
 * A child killed by a signal reports a null code; that must never be read
 * as success.
 *
 * @param {number | null} code
 * @returns {number}
 */
export function exitCodeFor(code) {
  return typeof code === "number" ? code : 1;
}

/**
 * Whether the server may be started: the build output must exist and
 * must have been produced after the watcher started, so a stale `dist`
 * from an earlier run can never boot the server before tsc recompiles.
 *
 * @param {number | null} entryMtimeMs mtime of dist/main.js, null if missing
 * @param {number} startedAtMs when the runner started
 * @returns {boolean}
 */
export function isFreshBuild(entryMtimeMs, startedAtMs) {
  return entryMtimeMs !== null && entryMtimeMs >= startedAtMs;
}
