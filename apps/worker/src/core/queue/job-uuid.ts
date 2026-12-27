import { createHash } from "node:crypto";
import { UuidValueObject } from "@jsisques/ddd-kit/domain";
import { JOB_UUID_NAMESPACE } from "./job-uuid-namespace.constants";

/**
 * The UUID of a job, the same each time it is delivered: its own id when that
 * is a UUID, and otherwise a version 5 UUID (RFC 9562) of the queue and the id.
 */
export function jobUuid(queue: string, jobId: string): string {
  try {
    return new UuidValueObject(jobId).value;
  } catch {
    const bytes = createHash("sha1")
      .update(Buffer.from(JOB_UUID_NAMESPACE.replaceAll("-", ""), "hex"))
      .update(`${queue}:${jobId}`)
      .digest()
      .subarray(0, 16);
    bytes[6] = (bytes[6]! & 0x0f) | 0x50;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    return bytes
      .toString("hex")
      .replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
  }
}
