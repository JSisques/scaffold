import type { INestApplicationContext } from "@nestjs/common";

/**
 * What a `*.seed.ts` file exports as `seed`. It adds the example data that is
 * missing, changes nothing that exists, and answers how much it added.
 */
export type Seed = (app: INestApplicationContext) => Promise<number>;
