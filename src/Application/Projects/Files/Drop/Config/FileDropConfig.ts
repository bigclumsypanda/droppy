/** Every one is decoded by the webview and re-encoded to PNG/JPEG before it is stored. */
export const REFERENCE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "ico"]);

/** BOM, whitespace, XML declaration, comments, doctype. */
export const SVG_TEXT_PROLOG = /^(?:\uFEFF|\s+|<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>)*/i;

export const SVG_TEXT_ROOT = /^<svg[\s/>]/i;
