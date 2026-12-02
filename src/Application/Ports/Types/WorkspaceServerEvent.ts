export type WorkspaceServerEvent = { readonly kind: "message"; readonly line: string } | { readonly kind: "log"; readonly line: string } | { readonly kind: "exit"; readonly code: number | null };
