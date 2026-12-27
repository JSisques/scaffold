import type { INestApplication, Provider } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AppModule } from "../src/app.module";

/**
 * The real app listening on a free port. It takes no jobs until the test starts
 * its `QueueJobRunner`, as `main.ts` does.
 */
export async function startApp(
  providers: Provider[] = [],
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    providers,
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.listen(0);
  return app;
}
