module.exports = {
  ...require("./jest.shared.cjs"),
  rootDir: "test",
  testRegex: ".*\\.e2e-spec\\.ts$",
  setupFiles: ["<rootDir>/setup-env.ts"],
};
