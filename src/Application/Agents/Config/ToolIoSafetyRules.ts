/** Transcript display only. */
export const REVISION_EVENT_MAX_AFFECTED_IDS = 12;

export const TOOL_RESULT_MESSAGE_MAX_CHARS = 500;

/** Kept by the chat activity inspector. */
export const TOOL_IO_MAX_CHARS = 4000;
export const TOOL_IO_MAX_DEPTH = 3;
export const TOOL_IO_MAX_ITEMS = 16;

/** Tool → the result field that labels its image preview. */
export const TOOL_IMAGE_PREVIEW_LABELS: Readonly<Record<string, string>> = {
  read_project_file: "name",
  view_chat_attachment: "name",
};

export const TOOL_IO_REDACTED_KEYS: ReadonlySet<string> = new Set([
  "apikey",
  "api-key",
  "api_key",
  "baseurl",
  "base-url",
  "base_url",
  "credential",
  "credentials",
  "password",
  "secret",
  "secrets",
  "token",
  "tokens",
  "authorization",
  "database64",
  "dataurl",
  "modeldataurl",
  "thumbnaildataurl",
]);

export const TOOL_IO_DATA_URL = /^data:[a-z0-9/+.-]+;base64,/i;
export const TOOL_IO_BASE64_RUN = /^[A-Za-z0-9+/=]{256,}$/;
