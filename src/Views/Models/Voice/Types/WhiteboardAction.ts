export type WhiteboardAction = { readonly kind: "command"; readonly command: string } | { readonly kind: "link"; readonly url: string } | { readonly kind: "sign_in"; readonly server: string };
