/** What the api keeps, in a cookie, between the two steps of a sign in. */
export interface ISignInTransaction {
  state: string;
  nonce: string;
  verifier: string;
}
