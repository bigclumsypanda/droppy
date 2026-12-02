import { MutationFingerprint } from "./MutationFingerprint";

/**
 * Derived from the tool name plus the input, which already carries the resolved `baseRevision`: two intentional repeats
 * differ (the revision advanced in between), while an identical call against an unchanged revision gets the same key and
 * replays the original result instead of applying twice.
 */
export class MutationOperationId
{
  static derive(toolName: string, input: Record<string, unknown>): string
  {
    const payload = MutationFingerprint.stableStringify({ ...input, tool: toolName });

    return `op-${MutationOperationId.fnv1a(payload)}`;
  }

  private static fnv1a(value: string): string
  {
    let hash = 0x811c9dc5;

    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }

    return hash.toString(16).padStart(8, "0");
  }
}
