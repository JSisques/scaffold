# @repo/nest-scripts

What the NestJS apps use instead of the Nest CLI, which pins its own TypeScript 6
while the repository uses 7. Each command works on the app that runs it:

- `nest-dev`: compiles `src/` into `dist/` and starts the server again on each
  change. It also resolves the `@/` imports, which Node.js does not know, and
  reads the `.env` of the app, if there is one.
- `check-dist-aliases`: fails the build when `dist/` still has an `@/` import.

An app uses them in its `package.json`, with `@repo/nest-scripts` in its
development dependencies:

```json
{
  "scripts": {
    "build": "tsc -p tsconfig.build.json && tsc-alias -p tsconfig.build.json && check-dist-aliases",
    "dev": "nest-dev"
  }
}
```
