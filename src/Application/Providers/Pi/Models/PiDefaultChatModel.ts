import type { PiProviderModelSummary } from "../Types/PiProviderModelSummary";
import type { PiProviderSummary } from "../Types/PiProviderSummary";

/** The default provider's default model, unless the user switched it off; other providers' defaults do not count. */
export class PiDefaultChatModel
{
  static isDefault(provider: PiProviderSummary, model: PiProviderModelSummary): boolean
  {
    return provider.isDefault && model.isDefault && model.enabled;
  }
}
