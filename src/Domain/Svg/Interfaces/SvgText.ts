/** Whitespace and significant `<text>` content are preserved. */
export interface SvgText
{
  readonly kind: "text";
  readonly data: string;
}
