import type { LauncherFeed } from "@/Application/Ports/Interfaces/LauncherFeed";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";

import type { ChatAsk } from "../../Chat/Navigation/Interfaces/ChatAsk";
import type { VoiceSnapshot } from "../../Voice/Interfaces/VoiceSnapshot";

export interface LauncherSessionParts
{
  readonly voice: {
    snapshot(): VoiceSnapshot;
    subscribe(listener: () => void): () => void;
    toggleListening(): Promise<void>;
    /** 0..1: the user's, or Droppy's while it speaks. */
    level(): number;
  };
  readonly launcher: Pick<LauncherPort, "feedLauncher" | "dismissLauncher">;
  readonly overlay: Pick<OverlayPort, "holdDroppy">;
  readonly ask: (ask: ChatAsk) => void;
  readonly inputOn: () => boolean;
  readonly listens: () => boolean;
  readonly handsFree: () => boolean;
  readonly theme: () => { readonly className: string; readonly style: string };
  readonly commands: () => LauncherFeed["commands"];
  readonly place: () => LauncherFeed["place"];
  readonly recalled: () => LauncherFeed["recalled"];
}
