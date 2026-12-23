// Jest options shared by the unit (jest.config.cjs) and e2e
// (jest.e2e.config.cjs) runs.
//
// Several dependencies are ESM-only (Nest 12, the DDD kit, MikroORM...), but
// Jest runs the specs as CommonJS, so @swc/jest must transform them too.
// transformIgnorePatterns uses forward slashes only on purpose: Jest
// rewrites path separators in these patterns on Windows, which breaks
// backslashes and character classes.
module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  testEnvironment: "node",
  transformIgnorePatterns: [
    "/node_modules/(?!(.*(@nestjs|@jsisques|@mikro-orm|kysely|uuid|reflect-metadata)/))",
  ],
  transform: {
    "^.+\\.(m?t|m?j)s$": [
      "@swc/jest",
      {
        module: { type: "commonjs" },
        jsc: {
          target: "es2022",
          parser: { syntax: "typescript", decorators: true },
          transform: {
            legacyDecorator: true,
            decoratorMetadata: true,
            useDefineForClassFields: false,
          },
        },
      },
    ],
  },
};
