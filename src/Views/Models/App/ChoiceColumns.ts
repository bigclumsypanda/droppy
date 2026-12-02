/**
 * Rows as even as the width allows: ten tiles where eight fit are two rows of five, not eight and two; fewer tiles than
 * fit keep their widest size rather than stretch across.
 */
export class ChoiceColumns
{
  /** Widths in rem. */
  static of(width: number, count: number, size: { readonly min: number; readonly gap: number }): number
  {
    const fit = Math.max(1, Math.floor((width + size.gap) / (size.min + size.gap)));
    const rows = Math.ceil(Math.max(1, count) / fit);

    return Math.ceil(Math.max(1, count) / rows);
  }
}
