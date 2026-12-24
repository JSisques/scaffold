import { describe, expect, it } from "vitest";
import { GraphqlModule } from "@jsisques/nestjs-kit/graphql";
import { Test } from "@nestjs/testing";
import { RootResolver } from "./root.resolver";

describe("RootResolver", () => {
  it("lets the app boot with no other resolver, as when the example is removed", async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        GraphqlModule.forRoot({ autoSchemaFile: true, maxComplexity: 500 }),
      ],
      providers: [RootResolver],
    }).compile();
    const app = moduleRef.createNestApplication();

    await expect(app.init()).resolves.toBeDefined();
    await app.close();
  });
});
