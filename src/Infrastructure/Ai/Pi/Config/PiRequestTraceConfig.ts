export const PI_REQUEST_TRACE_CAPACITY = 300;

/** Exposed for devtools / MCP inspection. */
export const PI_REQUEST_TRACE_GLOBAL = "__droppyLlmTrace";

export const PI_REQUEST_TRACE_LOG_TAG = "[droppy-llm]";

export const PI_REQUEST_TRACE_CONVERSATION_KEYS = ["messages", "input", "contents"] as const;

/** Where the system prompt travels outside the conversation array. */
export const PI_REQUEST_TRACE_SYSTEM_KEYS = ["system", "instructions", "systemInstruction", "systemPrompt"] as const;

export const PI_REQUEST_TRACE_PREVIEW_CHARS = 400;
