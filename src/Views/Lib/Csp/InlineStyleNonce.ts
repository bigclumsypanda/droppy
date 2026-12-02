/**
 * The release CSP is `style-src 'self'` plus a per-load nonce Tauri stamps on `index.html`'s inline `<style>`; a
 * `<style>` created later without it is dropped (the dialog scroll lock, react-style-singleton via
 * `__webpack_nonce__`). Dev builds carry no nonce.
 */
export class InlineStyleNonce
{
  static share(document: Document): void
  {
    const nonce = InlineStyleNonce.current(document);

    if (nonce === "") {
      return;
    }

    Reflect.set(globalThis, "__webpack_nonce__", nonce);
  }

  /** Empty in dev builds. */
  static current(document: Document): string
  {
    return document.querySelector<HTMLStyleElement>("style[nonce]")?.nonce ?? "";
  }
}
