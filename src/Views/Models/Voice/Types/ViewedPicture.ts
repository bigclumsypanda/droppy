export type ViewedPicture = { readonly kind: "picture"; readonly url: string | null; readonly query: string | null } | { readonly kind: "drawing"; readonly svg: string };
