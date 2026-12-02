import type { GraphicsVendor } from "../Types/GraphicsVendor";

export interface ComputeHardware
{
  readonly cpu: { readonly name: string; readonly threads: number; readonly memoryMb: number };
  readonly cards: readonly {
    readonly key: string;
    readonly name: string;
    readonly vendor: GraphicsVendor;
    /** For a card built into the CPU: the share of the computer's memory it may take. */
    readonly memoryMb: number;
    readonly integrated: boolean;
  }[];
}
