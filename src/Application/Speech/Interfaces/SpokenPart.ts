import type { SpokenAudio } from "./SpokenAudio";

/** A voice on the GPU sends parts as they are made, so the first words sound while the rest is generated. */
export interface SpokenPart extends SpokenAudio
{
  /** The sentence is whole with this part (which may hold no samples). */
  readonly last: boolean;
}
