import type { ChatModelCatalog } from "../Interfaces/ChatModelCatalog";
import type { ResolvedChatModel } from "../Interfaces/ResolvedChatModel";

/** Switching the mode tells the composer the list changed, as a provider change does. */
export class SwitchingChatModelCatalog implements ChatModelCatalog
{
  private readonly catalogs: { readonly own: ChatModelCatalog; readonly acp: ChatModelCatalog };
  private readonly acpOn: () => boolean;
  private readonly modeChanges: (listener: () => void) => () => void;

  constructor(catalogs: { readonly own: ChatModelCatalog; readonly acp: ChatModelCatalog }, mode: { readonly acpOn: () => boolean; readonly subscribe: (listener: () => void) => () => void })
  {
    this.catalogs = catalogs;
    this.acpOn = mode.acpOn;
    this.modeChanges = mode.subscribe;
  }

  list(): Promise<readonly ResolvedChatModel[]>
  {
    return (this.acpOn() ? this.catalogs.acp : this.catalogs.own).list();
  }

  subscribe(listener: () => void): () => void
  {
    let acp = this.acpOn();
    const own = this.catalogs.own.subscribe(listener);
    const agent = this.catalogs.acp.subscribe(listener);

    const mode = this.modeChanges(() => {
      if (this.acpOn() !== acp) {
        acp = this.acpOn();
        listener();
      }
    });

    return () => {
      own();
      agent();
      mode();
    };
  }
}
