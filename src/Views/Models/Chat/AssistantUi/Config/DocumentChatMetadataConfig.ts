export const DOCUMENT_CHAT_METADATA_KEY = "droppy" as const;

/** A user message that is news for the agent (a job ended, a reminder came due), not the user's words. */
export const NOTICE_METADATA = { custom: { [DOCUMENT_CHAT_METADATA_KEY]: { user: { attachments: [], notice: true } } } } as const;
