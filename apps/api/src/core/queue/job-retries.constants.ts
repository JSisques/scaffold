export const JOB_RETRIES = {
  attempts: 3,
  backoff: { type: "exponential", delay: 1_000 },
} as const;
