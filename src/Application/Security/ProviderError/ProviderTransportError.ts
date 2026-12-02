import type { ProviderTransportErrorCode } from "../Types/ProviderTransportErrorCode";

/** Never carries raw native error text, URLs, headers or request bodies. */
export class ProviderTransportError extends Error
{
  readonly transportCode: ProviderTransportErrorCode;

  constructor(code: ProviderTransportErrorCode, message: string)
  {
    super(message);
    this.name = "ProviderTransportError";
    this.transportCode = code;
  }
}
