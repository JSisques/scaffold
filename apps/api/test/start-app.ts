import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import type { JWTPayload } from "jose";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/core/http/configure-app";
import { accessToken, testProvider } from "./fake-provider";

/** The real app, with the HTTP setup of `main.ts`, listening on a free port. */
export async function startApp(): Promise<NestExpressApplication> {
  await testProvider();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0);
  return app;
}

/** The requests of a signed in user. */
export async function signedIn(app: INestApplication, claims?: JWTPayload) {
  return request
    .agent(app.getHttpServer())
    .auth(await accessToken(claims), { type: "bearer" });
}
