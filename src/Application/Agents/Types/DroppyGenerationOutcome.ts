/** A step-limit hit is a structured outcome, not a hang. */
export type DroppyGenerationOutcome = "completed" | "step-limit" | "cancelled" | "interrupted" | "error";
