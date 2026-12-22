import { resolvePort } from "./port";

describe("resolvePort", () => {
  it.each([
    [undefined, 3000],
    ["", 3000],
    ["   ", 3000],
    ["4000", 4000],
    ["1", 1],
    ["65535", 65535],
  ])("resolves %p to %p", (value, expected) => {
    expect(resolvePort(value)).toBe(expected);
  });

  it.each(["abc", "0", "70000", "3.5", "-1", "80a"])(
    "rejects %p with a clear error",
    (value) => {
      expect(() => resolvePort(value)).toThrow(`Invalid PORT: "${value}"`);
    },
  );
});
