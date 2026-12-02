export type WhiteboardActionState = { readonly phase: "idle" } | { readonly phase: "busy" } | { readonly phase: "done"; readonly ok: boolean; readonly line: string; readonly output?: string };
