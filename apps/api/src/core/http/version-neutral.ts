import { type DynamicModule, VERSION_NEUTRAL } from "@nestjs/common";
import { VERSION_METADATA } from "@nestjs/common/constants";

/**
 * Keeps the controllers of a library module out of the version of REST: they
 * are not ours, so they cannot declare it in `@Controller`.
 */
export function versionNeutral(module: DynamicModule): DynamicModule {
  for (const controller of module.controllers ?? []) {
    Reflect.defineMetadata(VERSION_METADATA, VERSION_NEUTRAL, controller);
  }
  return module;
}
