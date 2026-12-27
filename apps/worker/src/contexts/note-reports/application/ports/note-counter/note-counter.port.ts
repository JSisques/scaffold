export const NOTE_COUNTER_PORT_TOKEN = Symbol("NOTE_COUNTER_PORT_TOKEN");

/** A port, because a command cannot import a `-read` repository of the domain. */
export interface INoteCounterPort {
  countCreatedUntil(until: Date): Promise<number>;
}
