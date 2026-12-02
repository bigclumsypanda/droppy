import type { GraphicsVendor } from "../Types/GraphicsVendor";
import type { SpeechBackend } from "../Types/SpeechBackend";

export interface SpeechRuntimeInfo
{
  /** `cpu`, or the backend and the card's key (`directml:1002-744c`). */
  readonly id: string;
  readonly backend: SpeechBackend;
  readonly device: string;
  /** Null for the CPU. */
  readonly vendor: GraphicsVendor | null;
  /** Built into the CPU (mostly slower than the CPU at these models). */
  readonly integrated: boolean;
  /** `CUDA`, `DirectML`, `Metal`; null for the CPU. */
  readonly api: string | null;
  /** Megabytes. */
  readonly memoryMb: number;
  /** Megabytes. */
  readonly videoMemoryMb: number;
  /** Megabytes still to download to run here (Whisper's full-precision files for DirectML). */
  readonly downloadMb: number;
  /** Its engine is on this computer. */
  readonly ready: boolean;
}
