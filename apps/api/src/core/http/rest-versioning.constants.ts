import { VersioningType, type VersioningOptions } from "@nestjs/common";

/** Every controller is under `/v1`, unless it declares another version. */
export const REST_VERSIONING: VersioningOptions = {
  type: VersioningType.URI,
  defaultVersion: "1",
};
