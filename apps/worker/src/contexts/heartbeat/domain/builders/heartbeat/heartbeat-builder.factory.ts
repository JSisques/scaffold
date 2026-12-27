import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { HeartbeatBuilder } from "./heartbeat.builder";

export const HEARTBEAT_BUILDER_FACTORY_TOKEN = Symbol(
  "HEARTBEAT_BUILDER_FACTORY_TOKEN",
);

export type IHeartbeatBuilderFactory = IBuilderFactory<HeartbeatBuilder>;

export class HeartbeatBuilderFactory implements IHeartbeatBuilderFactory {
  create(): HeartbeatBuilder {
    return new HeartbeatBuilder();
  }
}
