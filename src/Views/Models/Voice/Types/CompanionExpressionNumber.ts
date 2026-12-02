import type { CompanionExpression } from "../Interfaces/CompanionExpression";

/** Every feature of a face that is a number (all but the wink). */
export type CompanionExpressionNumber = Exclude<keyof CompanionExpression, "wink">;
