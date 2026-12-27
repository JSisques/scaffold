import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { ActivityBuilder } from "./activity.builder";

export const ACTIVITY_BUILDER_FACTORY_TOKEN = Symbol(
  "ACTIVITY_BUILDER_FACTORY_TOKEN",
);

export type IActivityBuilderFactory = IBuilderFactory<ActivityBuilder>;

export class ActivityBuilderFactory implements IActivityBuilderFactory {
  create(): ActivityBuilder {
    return new ActivityBuilder();
  }
}
