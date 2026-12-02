import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";

export interface Migration
{
  readonly version: number;
  readonly name: string;
  /** Applied in one transaction with this migration. */
  readonly up: readonly DatabaseStep[];
}
