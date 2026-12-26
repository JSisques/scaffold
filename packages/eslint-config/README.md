# `@turbo/eslint-config`

Collection of internal eslint configurations.

`nest` is a function: `config({ root: import.meta.dirname })`. It applies the
TypeScript, NestJS and DDD rules of `@jsisques/eslint-config`.

`react` is a function too, `config({ root: import.meta.dirname })`, for a React
app that calls its API with REST. It applies the TypeScript, React,
accessibility and context rules of `@jsisques/eslint-config`.
