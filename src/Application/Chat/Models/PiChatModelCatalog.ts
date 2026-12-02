import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";

import type { ChatModelCatalog } from "../Interfaces/ChatModelCatalog";
import type { ResolvedChatModel } from "../Interfaces/ResolvedChatModel";
import { PiChatModelLister } from "./PiChatModelLister";

export class PiChatModelCatalog implements ChatModelCatalog
{
  private readonly registry: PiProviderRegistry;

  constructor(registry: PiProviderRegistry)
  {
    this.registry = registry;
  }

  list(): Promise<readonly ResolvedChatModel[]>
  {
    return PiChatModelLister.list(this.registry);
  }

  subscribe(listener: () => void): () => void
  {
    return this.registry.subscribe(listener);
  }
}
