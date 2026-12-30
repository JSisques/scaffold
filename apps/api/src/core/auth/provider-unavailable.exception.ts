import { ApplicationException } from "@jsisques/ddd-kit/application";

/** The provider did not answer: the user may well be valid. */
export class ProviderUnavailableException extends ApplicationException<
  typeof ProviderUnavailableException.CODE
> {
  static readonly CODE = "PROVIDER_UNAVAILABLE";

  constructor(cause: unknown) {
    super(
      ProviderUnavailableException.CODE,
      "The identity provider is not available",
      { cause },
    );
  }
}
