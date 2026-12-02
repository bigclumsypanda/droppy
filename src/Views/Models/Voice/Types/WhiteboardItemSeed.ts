import type { WhiteboardArea } from "@/Application/Agents/Interfaces/WhiteboardArea";

import type { WhiteboardContent } from "./WhiteboardContent";

/** `area` null: Droppy arranges it. */
interface WhiteboardCallPlace
{
  readonly id: string;
  /** `#n`: blocks counted through the chat in the order shown. */
  readonly number: number;
  readonly area: WhiteboardArea | null;
  /** The `say` before it (`text` for plain text); null when shown before any words. */
  readonly after: string | null;
  /** The id of the user's request it answers. */
  readonly turn: string;
}

/** Before the conversation around it says what answered or replaced it. */
export type WhiteboardItemSeed = WhiteboardCallPlace & WhiteboardContent;
