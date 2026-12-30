# Feature: OpenAPI document of the api

Issue: [#78](https://github.com/JSisques/scaffold/issues/78). Branch: `feat/openapi-document` (from `origin/main` 8f3b017).
Publishes the REST transport as an OpenAPI document, and generates the types of the web app from it.

## Specs

- S1 (#78): "The document is valid and covers every REST endpoint of `notes`, with its errors". "It includes the filters, the sort and the pages of the lists, and the Problem Details of the errors."
- S2 (#78): "A test checks that the real responses match the document"
- S3 (#78): "No field is declared twice by hand"
- S4 (#78): "The web app has no hand-written types for the requests and responses of the api". "The web app generates its types from that file, not from a running api."
- S5 (#78): "Renaming a field of a response makes `pnpm run check` fail in the web app once the types are generated again"
- S6 (#78): "CI fails if someone changes an endpoint and does not update the document". "CI fails when the document or the types are out of date."
- S7 (#78): "The README explains how to update it, and "Remove a transport" says what to delete"
- S8 (#78): "A script writes the document to a file in the repository, without a database."

## Design

- `@nestjs/swagger` 12.2.0 reads the Zod schema of `@Body({ schema })` and the response classes, with `@ApiProperty` in each field. The lint only allows a class in a response DTO, so a Zod schema there was discarded.
- The general part (`ListCriteria`, Problem Details) stays in `apps/api/src/core/openapi/`: nestjs-kit is another repository, and it has no helper today.
- The document is not served from the api: nobody asks for it yet, and the file is in the repository.
- `openapi-typescript` and `@hey-api/openapi-ts` need the JS API of TypeScript, which 7 does not have. `swagger-typescript-api` brings its own.
- `pnpm run openapi` writes both files. CI runs it and fails when git sees a difference.
- Use Node 26.

## Tasks

- [x] T1 (S1, S3, S8): the response schemas, the decorators and the script. Route: inline.
- [x] T2 (S2): e2e test of the real responses against the document. Route: inline.
- [x] T3 (S4, S5): generated types in the web app. Route: inline.
- [x] T4 (S6, S7): CI and READMEs, each with the unit that it describes. Route: inline.

## Log

- L1 (user, verbatim): "Tenemos que hacer esta https://github.com/JSisques/scaffold/issues/78"
- L2 (evidence): renaming `title` in the response and writing the files again makes `pnpm run check` fail in `@repo/web`. Renaming `content` does not: the web app does not read it from a response. Both make the CI step fail.
- L3 (evidence): changing `jobId` in `openapi.json` by hand makes `test/openapi.e2e-spec.ts` fail.
- L4 (decision): the generated types keep the `eslint-disable` that the generator writes. Nobody edits that file.
- L5 (evidence): `check`, `test`, the e2e of the api (174) and the ones in a browser (3) pass. The native review of the first commit was approved (tier high, due for the CI file); its five advisories are corrected in the second one.
- L6 (evidence): an independent verification met S1-S8 and found that the document missed the errors of a body that cannot be read (400, 413, 415). They are added to both `POST` endpoints, with their test.
- L7 (user, verbatim): "mergea y limpia"
