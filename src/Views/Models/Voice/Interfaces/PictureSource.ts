/** The words find another picture when the link fails. */
export interface PictureSource
{
  readonly url: string | null;
  readonly query: string | null;
  readonly fit: "contain" | "cover";
  readonly alt: string;
}
