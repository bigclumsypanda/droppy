/** Carried out in this order. `duck` lowers Droppy's voice under the user's until their words are said. */
export type TurnEffect = "stop-turn" | "open-new-chat" | "send" | "queue" | "yield-control" | "yield-waiting" | "yield-any" | "duck";
