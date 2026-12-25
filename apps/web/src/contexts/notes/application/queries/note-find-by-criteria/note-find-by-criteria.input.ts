import type { Criteria } from "@jsisques/ddd-kit/domain";

export interface INoteFindByCriteriaInput {
  criteria: Criteria;
  /** Cancels the request when nobody waits for the answer. */
  signal?: AbortSignal;
}
