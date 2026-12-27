// Configuration of the MikroORM CLI, which runs the compiled file in `dist/`.
// The app itself loads its entities from each context module instead.
import { loadConfig } from "@/core/config/load-config";
import { mikroOrmOptions } from "./mikro-orm.options";

export default {
  ...mikroOrmOptions(loadConfig(process.env).databaseUrl),
  entities: ["dist/contexts/**/*.entity.js"],
  entitiesTs: ["src/contexts/**/*.entity.ts"],
};
