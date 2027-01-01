import { SetupError } from "./error.ts";
import { evaluate, type Has } from "./parts.ts";

const IF = String.raw`setup:if\s+([a-z&|-]+)`;
const OPEN = String.raw`(?:\/\/|#|<!--|\{\/\*|\/\*)\s*`;
const CLOSE = String.raw`\s*(?:-->|\*\/\}?)?`;

const START_LINE = new RegExp(`^\\s*${OPEN}${IF}${CLOSE}\\s*$`);
const END_LINE = new RegExp(`^\\s*${OPEN}setup:end${CLOSE}\\s*$`);
// Inside a line of Markdown.
const SPAN = new RegExp(
  `<!--\\s*${IF}\\s*-->(.*?)<!--\\s*setup:end\\s*-->`,
  "g",
);
const ONE_LINE = new RegExp(`\\s*${OPEN}${IF}${CLOSE}`);

/**
 * Removes the marked lines of what is not kept:
 *
 * - From a line with only `setup:if <parts>` to the one with `setup:end`.
 * - The line that ends in `setup:if <parts>`.
 * - In Markdown, the text between both, in one line.
 *
 * There is no mark for what is missing: another run could not write it again.
 * `keep` leaves the marks of the rest, for that run.
 */
export function applyMarkers(
  content: string,
  has: Has,
  { keep, path }: { keep: boolean; path: string },
): string {
  if (!content.includes("setup:")) return content;
  const open: boolean[] = [];
  const lines: string[] = [];
  content.split("\n").forEach((original, index) => {
    const fail = (problem: string) => {
      throw new SetupError(`${path}:${index + 1}: ${problem}`);
    };
    const shown = open.every(Boolean);
    const start = START_LINE.exec(original);
    if (start) {
      const met = evaluate(start[1]!, has);
      if (shown && met && keep) lines.push(original);
      open.push(met);
      return;
    }
    if (END_LINE.test(original)) {
      if (open.length === 0) fail("setup:end without a setup:if");
      if (shown && keep) lines.push(original);
      open.pop();
      return;
    }
    if (!shown) return;
    const line = original.replace(SPAN, (span, parts: string, text: string) =>
      evaluate(parts, has) ? (keep ? span : text) : "",
    );
    const rest = line.replace(SPAN, "");
    const one = ONE_LINE.exec(rest);
    if (one) {
      if (!evaluate(one[1]!, has)) return;
      lines.push(keep ? line : line.replace(ONE_LINE, ""));
      return;
    }
    if (rest.includes("setup:if") || rest.includes("setup:end")) {
      fail("a mark that is not understood");
    }
    lines.push(line);
  });
  if (open.length > 0) throw new SetupError(`${path}: a setup:if has no end`);
  return lines.join("\n");
}
