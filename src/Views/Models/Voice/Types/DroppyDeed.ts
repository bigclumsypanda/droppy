/** Something the user did to Droppy, waiting to be told; named after the switch that lets it be told. */
export type DroppyDeed = { readonly kind: "tripleClick"; readonly times: number } | { readonly kind: "shaken" } | { readonly kind: "moved"; readonly from: string; readonly to: string } | {
  readonly kind: "resized";
  readonly from: number;
  readonly to: number;
};
