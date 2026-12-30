import type { INestApplication, Provider } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AppModule } from "../src/app.module";

/** The real app listening on a free port, which takes jobs as soon as it can. */
export async function startApp(
  providers: Provider[] = [],
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    providers,
  }).compile();
  const app = moduleRef.createNestApplication();
  try {
    await app.listen(0);
  } catch (error) {
    // A test that expects the failure would leave the app open.
    await app.close();
    throw error;
  }
  return app;
}
