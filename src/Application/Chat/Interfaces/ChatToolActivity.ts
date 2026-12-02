import type { ChatToolKind } from "../Types/ChatToolKind";
import type { ChatToolStatus } from "../Types/ChatToolStatus";
import type { ChatToolFile } from "./ChatToolFile";
import type { ChatToolImagePreview } from "./ChatToolImagePreview";

export interface ChatToolActivity
{
  readonly toolCallId: string;
  readonly toolName: string;
  readonly kind: ChatToolKind;
  readonly status: ChatToolStatus;
  /** Bounded, redacted. */
  readonly input?: string | null;
  /** Bounded, redacted. */
  readonly output?: string | null;
  /** Never raw SVG; language-neutral (object names only). */
  readonly summary: string | null;
  readonly detail: string | null;
  /** Null for reads. */
  readonly revision: number | null;
  /** Idempotency key: retry safety. */
  readonly operationId: string | null;
  readonly durationMs: number | null;
  /** ISO time; absent for older calls. */
  readonly startedAt?: string | null;
  /** Never translated. */
  readonly affectedIds: readonly string[];
  readonly preview?: ChatToolImagePreview | null;
  readonly files?: readonly ChatToolFile[];
}
