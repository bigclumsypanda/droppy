/** After pi's coding agent (`packages/coding-agent/src/core/compaction`). */
export const PI_COMPACTION = {
  /** Share of the context window a request may fill before it is compacted. */
  threshold: 0.9,
  /** At most; a quarter of the window on a small model. */
  keepRecentTokens: 20_000,
  keepRecentShare: 0.25,
  /** The rest is said to be cut. */
  toolResultChars: 2_000,
  summaryTokens: 8_192,
  /** Most recently used kept. */
  rememberedChats: 32,
} as const;

export const COMPACTION_SYSTEM_PROMPT =
  `You are a context summarization assistant. Your task is to read a conversation between a user and an AI assistant, then produce a structured summary following the exact format specified.

Do NOT continue the conversation. Do NOT respond to any questions in the conversation. ONLY output the structured summary.`;

const SUMMARY_FORMAT = `## Goal
[What is the user trying to accomplish? Can be multiple items if the session covers different tasks.]

## Constraints & Preferences
- [Any constraints, preferences, or requirements mentioned by user]
- [Or "(none)" if none were mentioned]

## Progress
### Done
- [x] [Completed tasks/changes]

### In Progress
- [ ] [Current work]

### Blocked
- [Issues preventing progress, if any]

## Key Decisions
- **[Decision]**: [Brief rationale]

## Next Steps
1. [Ordered list of what should happen next]

## Critical Context
- [Any data, examples, or references needed to continue]
- [Or "(none)" if not applicable]

Keep each section concise. Preserve exact file paths, window titles, function names, and error messages. Write in the language the user writes in.`;

export const COMPACTION_PROMPT =
  `The messages above are a conversation to summarize. Create a structured context checkpoint summary that another LLM will use to continue the work. The last request may still be in progress: say what was already done for it.

Use this EXACT format:

${SUMMARY_FORMAT}`;

export const COMPACTION_UPDATE_PROMPT = `The messages above are NEW conversation messages to incorporate into the existing summary provided in <previous-summary> tags.

Update the existing structured summary with new information. RULES:
- PRESERVE all existing information from the previous summary
- ADD new progress, decisions, and context from the new messages
- UPDATE the Progress section: move items from "In Progress" to "Done" when completed
- UPDATE "Next Steps" based on what was accomplished
- PRESERVE exact file paths, function names, and error messages
- If something is no longer relevant, you may remove it

Use this EXACT format:

${SUMMARY_FORMAT}`;

/** Sent as a user message. */
export const COMPACTION_SUMMARY_OPENING = "The conversation history before this point was compacted into the following summary:";
