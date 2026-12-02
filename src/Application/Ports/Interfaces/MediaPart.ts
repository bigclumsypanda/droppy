interface MediaFile
{
  /** Seconds, when the file tells. */
  readonly duration: number | null;
  readonly sound: { readonly duration: number | null; readonly rate: number; readonly channels: number } | null;
  /** Only when the system can decode them; size as shown. */
  readonly pictures: { readonly width: number; readonly height: number; readonly duration: number | null; readonly frameRate: number | null } | null;
}

/** Seconds of the file. */
interface MediaLine
{
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** Base64 JPEG, numbered. */
interface MediaSheet
{
  readonly data: string;
  readonly width: number;
  readonly height: number;
  readonly columns: number;
  readonly rows: number;
  /** Seconds of the file. */
  readonly times: readonly number[];
  /** Left out: the same as the one before them. */
  readonly skipped: number;
}

export interface MediaPart
{
  readonly file: MediaFile;
  readonly from: number;
  readonly to: number;
  /** Null when nothing was asked to hear it, or the file has no sound. */
  readonly lines: readonly MediaLine[] | null;
  readonly sheet: MediaSheet | null;
  /** By frame number; a picture showing the same as the one before is left out. */
  readonly texts: readonly { readonly frame: number; readonly lines: readonly string[] }[];
  readonly notes: readonly string[];
  readonly timings: { readonly probeMs: number; readonly loadMs: number; readonly decodeMs: number; readonly hearMs: number; readonly picturesMs: number; readonly textMs: number };
}
