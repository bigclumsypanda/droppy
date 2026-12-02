/** Solid accepts only `#RGB`/`#RGBA`/`#RRGGBB`/`#RRGGBBAA`; anything else is rejected natively with `invalid_background`. */
export type RenderBackground = { readonly kind: "transparent" } | { readonly kind: "solid"; readonly color: string };
