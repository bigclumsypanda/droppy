export type TurnSignal = { readonly kind: "message"; readonly from: "composer" | "launcher" | "voice" | "news" } | { readonly kind: "voice-began" } | { readonly kind: "send-now" } | {
  readonly kind: "new-chat";
} | { readonly kind: "stop" };
