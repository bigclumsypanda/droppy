/**
 * Pi's `ThinkingLevel` set with `off` spelled `none`. `null` at call sites means no choice: Pi then runs `off`, or the
 * lowest level of a model that cannot stop thinking.
 */
export type DroppyReasoningEffort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
