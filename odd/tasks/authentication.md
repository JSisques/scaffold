# Feature: authentication with an external OpenID Connect provider

Issue: [#37](https://github.com/JSisques/scaffold/issues/37). Branch: `feat/api-authentication` (from `origin/main` 791c957).
The api accepts access tokens (JWT) of an external provider in its four transports, and the web app signs in with it.

## Specs

- S1 (#37): "Implement `IAuthenticator`: check the signature against the keys of the provider, the issuer, the audience and the expiry, and take the user and tenant from the claims."
- S2 (#37): "Implement `IAuthorizer` from the permissions of the token."
- S3 (#37): "Use the same authenticator in the four transports: `AuthModule.forRoot` for REST, GraphQL and tRPC, and the `AUTHENTICATOR` provider for MCP, without `allowAnonymous`."
- S4 (#37): "Read the issuer and the audience from environment variables. The app does not start without them."
- S5 (#37): "A request without valid credentials gets a 401 over REST, MCP and tRPC (also a subscription), and the equivalent error over GraphQL."
- S6 (#37): "A request without permission gets a 403 or its equivalent over REST, GraphQL and tRPC."
- S7 (#37): "An MCP tool call without permission is refused." (nestjs-kit 0.4.0, already installed, checks it.)
- S8 (#37): "Handlers can read the `userId` and `tenantId` of the request."
- S9 (#37): "`/health/live` and `/health/ready` stay public."
- S10 (#37): "The tests need no real provider."
- S11 (#37): "The README no longer says that authentication is pending, and explains how to configure it."
- S12 (#37): "`apps/web` signs in with the provider through `createSession` of `react-kit`: its HTTP client sends the access token, renews it after a 401, and the user can sign in and out."
- S13 (#37): "The app stores no users or passwords, and any compliant provider works."
- S14 (L2): the claims are chosen with `AUTH_PERMISSIONS_CLAIM` (default `scope`) and `AUTH_TENANT_CLAIM` (default `tenant_id`). The permissions accept a list or a text separated by spaces.
- S15 (L2): the web app signs in through the api, which keeps the refresh token in an HttpOnly cookie. JavaScript never sees it.
- S16 (L2): `mock-oauth2-server` in Docker is the provider of `pnpm dev` and of the tests in a browser. The tests of the api sign their own tokens, with no container.
- S17 (L4): `apps/api/.env.example` and `apps/worker/.env.example`, with values that work in local and no real secret. `dev`, `start`, the migrations and the seed read the `.env` of their app, if there is one. A variable that is already in the environment wins, so CI and Docker do not change.

## Design

### Tokens and permissions (T1)

- `src/core/config/auth-config.ts` (`loadAuthConfig(env)`) with its own injection token. Not inside `loadConfig`: the migrations use that one, and they must not need a provider.
- Required, each with a "Missing X" and an "Invalid X" error that says what is expected: `AUTH_ISSUER` (https, or http only for a loopback host), `AUTH_AUDIENCE`. Optional: the two claims of S14.
- A claim name is looked up first as an exact key, because some have dots (`https://app.example/roles`), and then as a path (`realm_access.roles`).
- `src/core/auth/`: the discovery of the provider (`openid-client`), lazy and shared, that is tried again after a failure, so the app starts without the provider; the authenticator (`jose`, `createRemoteJWKSet` + `jwtVerify`, with `sub` and `exp` required); the authorizer; the module.
- A fault of the token is an `UnauthenticatedException` (401). A provider that does not answer is another exception, answered 503: a valid user must not be signed out because of it.
- `IAuthorizer.can(userId, tenantId, permission)` gets no token, the kit rebuilds the principal, and MCP opens another message inside the request. So an `AsyncLocalStorage` of our own, opened by a middleware around the whole request, holds the grant (`userId`, `tenantId`, permissions). The authenticator writes it and the authorizer reads it, denying when there is none or when the user or the tenant do not match.
- Permissions: `notes.read`, `notes.write` (creating) and `note-reports.write`. The constants live in the `application/constants/` of each context. In tRPC, `requirePermissions` goes before `.input()`. The subscription needs `notes.read`.
- OpenAPI: bearer security, and 401, 403 and 503 where they apply.

### Session of the web app (T2)

REST, under `/v1/auth`, `@Public()`, only `POST`, in `src/core/session/`:

| Endpoint | What it does |
|---|---|
| `POST /v1/auth/authorization` | Answers `{ url }` of the provider, with PKCE, `state` and `nonce`, which it keeps in a short-lived HttpOnly cookie |
| `POST /v1/auth/sign-in` `{ code, state }` | Checks the state, exchanges the code, puts the refresh token in its cookie and answers `{ accessToken }` |
| `POST /v1/auth/refresh` | Renews with the cookie (and stores the new refresh token, if there is one) and answers `{ accessToken }`. No cookie or one that the provider rejects: 401 and the cookie is deleted. Provider down: 503 and the cookie stays |
| `POST /v1/auth/sign-out` | Revokes the refresh token, if the provider can, deletes the cookie and answers 204 |

- An `Origin` that is missing or is not the one of the web app gets a 403 (CSRF).
- Cookies: `HttpOnly`, `SameSite=Strict`, `Secure` unless the web app is on http, `Path=/api/v1/auth` (the path that the browser sees: the web app serves the api under `/api`). The refresh one lasts as long as the browser session.
- Also required: `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET` (its error never has the value), `AUTH_REDIRECT_URI` (the `/auth/callback` of the web app; its origin is the one allowed). Optional: `AUTH_SCOPE`, by default `openid offline_access`.
- The authorization request also sends `audience`, which Auth0 needs and the others ignore.
- Signing out does not close the session that the browser has in the provider: written in the README.

### Web (T3)

- `src/core/session/`: `createSession` with a client of its own, without `onUnauthorized` and with a time limit. The REST and the tRPC clients send the token and pass `session.refresh` to `onUnauthorized`.
- The callback is handled where the app starts, outside React: `StrictMode` runs an effect twice, and a code only works once.
- The user returns to the URL where they pressed "Sign in". Never to another origin.
- Three states: restoring, signed out (a button to sign in) and signed in (the app, with a button to sign out). A failure of the sign in or of the restoration shows its error and can be tried again.

## Tasks

- [x] T1 (S1-S10, S13, S14): authenticator, authorizer, permissions in the four transports, with their tests. Route: worker.
- [x] T2 (S13, S15): the session endpoints. Route: worker.
- [x] T3 (S12, S15): sign in and sign out in the web app. Route: worker.
- [x] T4 (S10, S16): the local provider, and the tests in a browser. Route: worker, with T3.
- [x] T5 (S11): READMEs, `infra/`, each with the unit that it describes. Route: worker.
- [x] T7 (S17): the example files of the api and the worker, what loads them, and the quick starts of both READMEs. Without a new dependency: `--env-file-if-exists` of Node.js. After T4, which decides the values of the local provider. Route: inline.
- [x] T6: verification of S1-S17 and review. Route: independent verifier.

## Log

- L1 (user, verbatim): "En su propio worktree hay que hacer esta https://github.com/JSisques/scaffold/issues/37"
- L2 (user choices): claims in "Variables de entorno, con valores por defecto"; sign in "A través de la api, con cookie"; provider "mock-oauth2-server en Docker".
- L4 (user, verbatim): "Otra pregunta, tenemos un env.example?", and to the proposal of one for the api, read by Node.js, or an issue that also covers the worker: "Añadelo para ambas".
- L5 (user, verbatim): "Tu me las das y yo las creo". The safety policy keeps the agent out of `.env*`, so the user creates both example files and checks that they are read.
- L6 (evidence): the user created `apps/worker/.env.example` and says that the worker started ("El worker ya arrancó"). With Node.js 26 and no `.env`, `dev` starts as before.
- L7 (evidence, T1 and T2): `check`, `test` and the e2e of the api (247) pass with Node.js 26. RED was observed first: 33 of 42 in authentication, 27 of 27 in the session. The api adds `iss` to the callback itself, because `openid-client` asks for it when a provider such as Keycloak announces it. `db:seed` starts the whole app, so it needs the variables too.
- L8 (evidence, T3 to T5): `check`, `test` (web 48, api 216, worker 97) and the tests in a browser (7) pass. The local provider lets its configured claims win over the typed ones, so the user `reader` exists to test the lack of a permission. The api part of T7 waits for the user to create its example file.
- L9 (slices): each commit is past 400 lines. The api and the web app go in one PR: between two, the web app of `main` would not work.
- L10 (verification): an independent verifier met S1-S4, S6-S10 and S12-S15, and found two defects, both corrected. The token command of the README gave a token without `sub`, and a token without `kid` got 503 instead of 401 when the provider publishes two keys (a test covers it). The README also warns that `AUTH_AUDIENCE` must not be the client id. S13 was not tested with a real Auth0, Keycloak or Entra.
- L11 (evidence): over `main` 9e078de, `check`, `test`, `openapi` with no diff, and the e2e of the api (248), the worker (27) and the browser (7) pass. A first run of the three failed by timeouts while another worktree ran its tests on the same machine and services (load 140).
- L12 (review): the whole range did not fit in one native review, so the commits were reorganized, with the same final content. The three with risk (tokens and permissions, session, web app) were approved. Of their advisories, corrected: 5 seconds at most for the provider, the redirect URI in its normal form, a test of a sign in without refresh token, and what to change in the browser test when REST is removed. The rest, after L13: the keys only over https, the last keys while the provider does not answer, a log of what fails in the session of the web app, and a subscription that ends with its token.
- L14 (review): the two commits of corrections were approved too. Of their advisories, corrected: an `exp` with decimals, and a check of the keys that fails is logged and tried again in 30 seconds. Left: a provider that rotates the refresh token and takes over 5 seconds to answer can sign the user out, as with any lost answer.
- L13 (user, verbatim): "Lo que has anotado habría que corregirlo no crees?"
- L15 (evidence): `check`, `test` (api 217, worker 97, web 48) and the e2e of the api (255), the worker (27) and the browser (7) pass over e8acf87. The user started the api and the web app with only the `.env` files ("Todo arrancado"). PR [#139](https://github.com/JSisques/scaffold/pull/139).
- L3 (evidence): JSisques/nestjs-kit#75 is closed and in 0.4.0, the version that the api has. No upgrade is needed; 0.5.0 breaks `MessagingModule` and is out of scope.
