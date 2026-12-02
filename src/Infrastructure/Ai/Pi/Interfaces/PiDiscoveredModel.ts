/** Metadata is optional in the spec; a server that omits it yields `null` and Droppy falls back to its defaults. */
export interface PiDiscoveredModel
{
  readonly id: string;
  /** `null` when the endpoint has none or it equals the id; the builder then uses the model id. */
  readonly name: string | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  /** `owned_by`, used for backend detection. */
  readonly owner: string | null;
}
