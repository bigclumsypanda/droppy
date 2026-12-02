/** A picture as base64 JPEG. */
export type DesktopClipboard =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "picture"; readonly data: string; readonly width: number; readonly height: number; readonly originalWidth: number; readonly originalHeight: number }
  | { readonly kind: "files"; readonly paths: readonly string[] }
  | { readonly kind: "concealed" }
  | { readonly kind: "empty" };
