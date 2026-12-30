import type { SessionState } from "@jsisques/react-kit/session";
import { createStore } from "zustand/vanilla";
import type { IAppSession, IFailure } from "@/core/session/app-session";

export interface IFakeSession {
  readonly status?: SessionState["status"];
  readonly failure?: IFailure;
  readonly signIn?: () => Promise<void>;
  readonly signOut?: () => Promise<void>;
}

/** A session for the specs and the stories, signed in unless it says so. */
export function fakeSession({
  status = "signed-in",
  failure = {},
  signIn = async () => {},
  signOut = async () => {},
}: IFakeSession = {}): IAppSession {
  const state = (
    status === "signed-in"
      ? { status, accessToken: "token" }
      : { status, accessToken: null }
  ) as SessionState;

  return {
    store: createStore<SessionState>(() => state),
    failure: createStore<IFailure>(() => failure),
    start: async () => {},
    refresh: async () => status === "signed-in",
    signIn,
    signOut,
  };
}
