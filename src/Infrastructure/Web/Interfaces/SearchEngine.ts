import type { EngineOutcome } from "../Types/EngineOutcome";

export interface SearchEngine
{
  /** The agent is told where results came from. */
  readonly name: string;
  /** An encyclopedia rather than the web: its results are said to be only that. */
  readonly partial: boolean;
  search(query: string, count: number, signal: AbortSignal): Promise<EngineOutcome>;
}
