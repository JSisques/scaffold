# Changelog

## 0.1.0 (2027-01-01)


### ⚠ BREAKING CHANGES

* run the jobs with the module of nestjs-kit ([#140](https://github.com/JSisques/scaffold/issues/140))
* **api:** authenticate with the tokens of an external provider ([#139](https://github.com/JSisques/scaffold/issues/139))
* **api:** a note with a wrong title or content answers the code INVALID_REQUEST. INVALID_STRING is now the code of each problem in `errors`.
* **api:** version the REST endpoints with /v1 ([#114](https://github.com/JSisques/scaffold/issues/114))
* **api:** rebuild the notes example on the ddd-kit conventions ([#63](https://github.com/JSisques/scaffold/issues/63))
* **api:** use nestjs-kit and the current ddd-kit ([#47](https://github.com/JSisques/scaffold/issues/47))

### Features

* add the templates of a web context ([#169](https://github.com/JSisques/scaffold/issues/169)) ([e513203](https://github.com/JSisques/scaffold/commit/e513203b6f815139f83f7f6af6594b83c3708647))
* add the templates of the api transports and their e2e tests ([#168](https://github.com/JSisques/scaffold/issues/168)) ([fd082e8](https://github.com/JSisques/scaffold/commit/fd082e89d00da7f23fb41b1dbc4dbfb0fb810980))
* add the templates of the layers of an api context ([#167](https://github.com/JSisques/scaffold/issues/167)) ([3a76af5](https://github.com/JSisques/scaffold/commit/3a76af5c124847ba60e45d6b43374aa65c483b2a))
* **api:** add a command to fill the local database with example data ([#126](https://github.com/JSisques/scaffold/issues/126)) ([1c8c57f](https://github.com/JSisques/scaffold/commit/1c8c57fcc82e0d98595acff8084948cccf8d7771))
* **api:** add an integration event example with outbox, BullMQ and a consumer ([#127](https://github.com/JSisques/scaffold/issues/127)) ([2e11c1e](https://github.com/JSisques/scaffold/commit/2e11c1e0734f7522bdfefef608a4565086da70f7))
* **api:** add CQRS buses, execution context and problem details ([#31](https://github.com/JSisques/scaffold/issues/31)) ([ce064b7](https://github.com/JSisques/scaffold/commit/ce064b75687de2eb81c8d2244e62aead7c86a589))
* **api:** add GraphQL transport ([#34](https://github.com/JSisques/scaffold/issues/34)) ([7994498](https://github.com/JSisques/scaffold/commit/79944987277df644bc22416cacb83c59fd5d43f3))
* **api:** add MCP transport and document the api base ([#35](https://github.com/JSisques/scaffold/issues/35)) ([2382e30](https://github.com/JSisques/scaffold/commit/2382e30551dc3c31cdbb8412861bbd7fdb0f8a3c))
* **api:** add NestJS api app to the monorepo ([#27](https://github.com/JSisques/scaffold/issues/27)) ([d43257b](https://github.com/JSisques/scaffold/commit/d43257b0a2ce2adbf392c07f9879c5df7135680b))
* **api:** add notes example context over REST ([#33](https://github.com/JSisques/scaffold/issues/33)) ([4e352f1](https://github.com/JSisques/scaffold/commit/4e352f1b9631920c72866c02a227bed6d7a5002d))
* **api:** add PostgreSQL with MikroORM ([#32](https://github.com/JSisques/scaffold/issues/32)) ([a9cc65c](https://github.com/JSisques/scaffold/commit/a9cc65c9f30569237d9030b97f2c6a3657d676bd))
* **api:** add security headers to every answer ([#110](https://github.com/JSisques/scaffold/issues/110)) ([63736c8](https://github.com/JSisques/scaffold/commit/63736c8334996a29c2fa6777ec843aa870793c35))
* **api:** add the metrics of nestjs-kit ([#112](https://github.com/JSisques/scaffold/issues/112)) ([5ddb7b2](https://github.com/JSisques/scaffold/commit/5ddb7b28f8cfb723de9b36fc9d77f516d4179def))
* **api:** answer with the fields that a value object rejected ([#133](https://github.com/JSisques/scaffold/issues/133)) ([0866b43](https://github.com/JSisques/scaffold/commit/0866b439f569afaf47c99fcc31cd0b5efba91877)), refs [#88](https://github.com/JSisques/scaffold/issues/88)
* **api:** authenticate with the tokens of an external provider ([#139](https://github.com/JSisques/scaffold/issues/139)) ([2b99235](https://github.com/JSisques/scaffold/commit/2b992358e4a5a0df852175f79ee1d9d2d538918a))
* **api:** enqueue note reports for the worker ([#125](https://github.com/JSisques/scaffold/issues/125)) ([b32a372](https://github.com/JSisques/scaffold/commit/b32a3729bcf9ee09ee3773d7bedda0ed3d8a1b37))
* **api:** limit the open gRPC streams of each user ([#155](https://github.com/JSisques/scaffold/issues/155)) ([35b3bc4](https://github.com/JSisques/scaffold/commit/35b3bc47169b704011319b4f010430089a21ff84))
* **api:** limit the requests of each client ([#113](https://github.com/JSisques/scaffold/issues/113)) ([8cfdffe](https://github.com/JSisques/scaffold/commit/8cfdffeb81193d32478851bccd8de7573ae7d91c))
* **api:** lint the api as DDD layers and add health endpoints ([#30](https://github.com/JSisques/scaffold/issues/30)) ([94a1c66](https://github.com/JSisques/scaffold/commit/94a1c66364e78fe27500e3c2fb09c29f6dc98406))
* **api:** lower the maximum complexity of a GraphQL operation to 100 ([#74](https://github.com/JSisques/scaffold/issues/74)) ([b6247f3](https://github.com/JSisques/scaffold/commit/b6247f3f1ba463debce8981bc2bd8bf1417757ac))
* **api:** publish the openapi document and generate the types of the web app ([#136](https://github.com/JSisques/scaffold/issues/136)) ([791c957](https://github.com/JSisques/scaffold/commit/791c957212c4680e92f212fcb4e340cb56f9ff44))
* **api:** serve grpc ([#141](https://github.com/JSisques/scaffold/issues/141)) ([56f3ab8](https://github.com/JSisques/scaffold/commit/56f3ab88d847481da64941f9535affedfbf4f18b))
* **api:** serve the notes over tRPC ([#104](https://github.com/JSisques/scaffold/issues/104)) ([1229ba0](https://github.com/JSisques/scaffold/commit/1229ba0f419ae124540600b3aab22b0e3abea42a))
* **api:** take the name of the table from the entity ([#101](https://github.com/JSisques/scaffold/issues/101)) ([8cc4228](https://github.com/JSisques/scaffold/commit/8cc422836a8175e0d6ba98d9274f4f6d7a6ca804))
* **api:** trace the requests with OpenTelemetry ([#118](https://github.com/JSisques/scaffold/issues/118)) ([8747b32](https://github.com/JSisques/scaffold/commit/8747b325cec7bda39484e6732e1d2b33c7c2ec5d))
* **api:** update and delete notes ([#147](https://github.com/JSisques/scaffold/issues/147)) ([fe7e9fa](https://github.com/JSisques/scaffold/commit/fe7e9fa7d340a614bba5f2f0f8d44f3d5291b909))
* **api:** use nestjs-kit and the current ddd-kit ([#47](https://github.com/JSisques/scaffold/issues/47)) ([8bec2c3](https://github.com/JSisques/scaffold/commit/8bec2c3e05d089ca38874a8cb472b1c06804a281))
* **api:** version the REST endpoints with /v1 ([#114](https://github.com/JSisques/scaffold/issues/114)) ([2d0911c](https://github.com/JSisques/scaffold/commit/2d0911c52c505ce36b1658adea33349e3939edc4))
* choose what a new project keeps with pnpm run setup ([#178](https://github.com/JSisques/scaffold/issues/178)) ([e870d7f](https://github.com/JSisques/scaffold/commit/e870d7f2f4d0573c220f14e2aef5e6bb9f7dc2a7))
* create a context with pnpm gen:context ([#170](https://github.com/JSisques/scaffold/issues/170)) ([ccd072c](https://github.com/JSisques/scaffold/commit/ccd072c6627c8b5752a827aa653210a00030dab0))
* create another worker with pnpm gen:worker ([#177](https://github.com/JSisques/scaffold/issues/177)) ([19b1ca7](https://github.com/JSisques/scaffold/commit/19b1ca7776da1d4fc18d75cb8454f3093eebbf2e))
* generate a context of the api and the web app ([#171](https://github.com/JSisques/scaffold/issues/171)) ([570a12c](https://github.com/JSisques/scaffold/commit/570a12c5cc91435e3629f8b21f016f43ccb55491))
* **infra:** add a Docker Compose deployment ([#44](https://github.com/JSisques/scaffold/issues/44)) ([f07fb16](https://github.com/JSisques/scaffold/commit/f07fb16b70d452bff735d5caa81f7ea43beba83f))
* **infra:** apply the migrations from the images of the apps ([#158](https://github.com/JSisques/scaffold/issues/158)) ([b13ad1e](https://github.com/JSisques/scaffold/commit/b13ad1e4a5b5f5e8505f89c02a1685edf4832491))
* **infra:** build the Docker images in CI and publish them in each release ([#153](https://github.com/JSisques/scaffold/issues/153)) ([74e2b90](https://github.com/JSisques/scaffold/commit/74e2b902b0d0dfadfaafa15c50873076e8e32c36))
* **infra:** deploy the monorepo to Kubernetes ([#164](https://github.com/JSisques/scaffold/issues/164)) ([eb84d5e](https://github.com/JSisques/scaffold/commit/eb84d5eee306a7f50e2dfea73439073cb127178d))
* **infra:** make and restore the PostgreSQL backups of the deployment ([#162](https://github.com/JSisques/scaffold/issues/162)) ([adf6f74](https://github.com/JSisques/scaffold/commit/adf6f74f202b0f5f158f06c444de2d83b30a0183))
* read and check the answers of the context generator ([#166](https://github.com/JSisques/scaffold/issues/166)) ([e387e54](https://github.com/JSisques/scaffold/commit/e387e54d685aef9e9ea80d558894a8793eeb9224))
* run the jobs with the module of nestjs-kit ([#140](https://github.com/JSisques/scaffold/issues/140)) ([377d49c](https://github.com/JSisques/scaffold/commit/377d49c260f3dda3c31dfec89c6c3c35b96b86c5))
* **web:** add a GraphQL client for the notes ([#145](https://github.com/JSisques/scaffold/issues/145)) ([c150738](https://github.com/JSisques/scaffold/commit/c150738a631330ded58572a753c3dde677a141cd))
* **web:** add a React web app on ui-kit and react-kit ([#77](https://github.com/JSisques/scaffold/issues/77)) ([a2f9ae6](https://github.com/JSisques/scaffold/commit/a2f9ae63a0604e7cac7bb4d3ef4fd7169355a7bc))
* **web:** add a tRPC client next to the one of REST ([#105](https://github.com/JSisques/scaffold/issues/105)) ([eecca42](https://github.com/JSisques/scaffold/commit/eecca424cff5f05061f0856ebea37e363fb56d35))
* **web:** edit and delete notes ([#148](https://github.com/JSisques/scaffold/issues/148)) ([039e3c8](https://github.com/JSisques/scaffold/commit/039e3c8ac81133fdad50532f530e8410b003f669))
* **web:** serve the web app in infra/compose ([#115](https://github.com/JSisques/scaffold/issues/115)) ([6a41678](https://github.com/JSisques/scaffold/commit/6a41678d8da29b3f99c3c55f70860cac8c68d63a))
* **web:** show the errors with the Alert of ui-kit ([#137](https://github.com/JSisques/scaffold/issues/137)) ([9e078de](https://github.com/JSisques/scaffold/commit/9e078dea70f7d1e698b6181e71f464a70dafe060))
* **web:** show the notes with the DataTable of ui-kit ([#120](https://github.com/JSisques/scaffold/issues/120)) ([e59529a](https://github.com/JSisques/scaffold/commit/e59529a5faaff3a283e5930df683b1adedfc3c21))
* **web:** use the theme of react-kit ([#111](https://github.com/JSisques/scaffold/issues/111)) ([c33d461](https://github.com/JSisques/scaffold/commit/c33d461dcfebac74e23e39c2b9d7d1d5c8e6515d))
* **worker:** add a NestJS worker app with BullMQ ([#117](https://github.com/JSisques/scaffold/issues/117)) ([2f62218](https://github.com/JSisques/scaffold/commit/2f62218e0efff478e6e8df0ab35294b149e829b0))
* **worker:** continue the traces of the api in the jobs ([#131](https://github.com/JSisques/scaffold/issues/131)) ([95bfef0](https://github.com/JSisques/scaffold/commit/95bfef09098aa9f29b268463ab675cd93f7ad242))


### Bug Fixes

* **api:** answer 400 to a filter PostgreSQL rejects ([#103](https://github.com/JSisques/scaffold/issues/103)) ([b1732e0](https://github.com/JSisques/scaffold/commit/b1732e0fefbba4e3f8887bb116bb2e23c9b5d6ec))
* **api:** answer 400 to a note with a NUL character ([#73](https://github.com/JSisques/scaffold/issues/73)) ([a160b1d](https://github.com/JSisques/scaffold/commit/a160b1dc9d06c4261b5a509de1e249f1423ecd34))
* **api:** answer the requests on kept connections while it stops ([#174](https://github.com/JSisques/scaffold/issues/174)) ([9414284](https://github.com/JSisques/scaffold/commit/9414284f34b904fccb583415dc0e4387807acee0))
* **api:** build the criteria of the MCP search tool with toCriteria ([#96](https://github.com/JSisques/scaffold/issues/96)) ([f70dc32](https://github.com/JSisques/scaffold/commit/f70dc32c27addb3d95e38aea11531addf0a6f477))
* **api:** keep the local PostgreSQL private and cancel long statements ([#42](https://github.com/JSisques/scaffold/issues/42)) ([415429a](https://github.com/JSisques/scaffold/commit/415429a239d60a35caae61a52acf4973ee912a3a))
* **deps:** update react monorepo ([#17](https://github.com/JSisques/scaffold/issues/17)) ([2d59f37](https://github.com/JSisques/scaffold/commit/2d59f37d08cca860a9ace52601ba8456e3fb719e))
* **infra:** restore without waiting for the copy outside the server ([#163](https://github.com/JSisques/scaffold/issues/163)) ([758a79c](https://github.com/JSisques/scaffold/commit/758a79ccb4e62e01d6f225457db6edfea6f7717d))
* **web:** answer the requests on kept connections while it stops ([#175](https://github.com/JSisques/scaffold/issues/175)) ([a5312b1](https://github.com/JSisques/scaffold/commit/a5312b1f239eed5b46124d2fb3881812e89fa2a2))
* **web:** give the language selector the look of the theme button ([#123](https://github.com/JSisques/scaffold/issues/123)) ([7d5d950](https://github.com/JSisques/scaffold/commit/7d5d95007ef9ce27729cca4c28a1b82d12bc52f7))


### Code Refactoring

* **api:** rebuild the notes example on the ddd-kit conventions ([#63](https://github.com/JSisques/scaffold/issues/63)) ([ef6baac](https://github.com/JSisques/scaffold/commit/ef6baac3b6bb50c1c6780aa0c38e0e8e113af8b1))
