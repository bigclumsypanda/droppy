export interface InspectorLayout
{
  readonly folded: (id: string) => boolean;
  readonly fold: (id: string, folded: boolean) => void;
  readonly height: (id: string) => number;
  readonly previewHeight: (id: string, height: number) => void;
  readonly commitHeight: (id: string, height: number) => void;
}
