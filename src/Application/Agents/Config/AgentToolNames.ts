/** Nothing outside these lists (plus namespaced project MCP server tools) ever reaches a model. */

/** Progressive skill disclosure: they read project records, never the filesystem. */
export const PROJECT_RESOURCE_TOOL_NAMES = ["load_skill", "read_skill_resource"] as const;

export const PROJECT_RESOURCE_TOOL_SET: ReadonlySet<string> = new Set(PROJECT_RESOURCE_TOOL_NAMES);

export const PROJECT_FILE_TOOL_NAMES = ["list_project_files", "read_project_file", "save_image_from_url"] as const;

export const PROJECT_FILE_TOOL_SET: ReadonlySet<string> = new Set(PROJECT_FILE_TOOL_NAMES);

/** Read-only. */
export const CHAT_ATTACHMENT_TOOL_NAMES = ["list_chat_attachments", "view_chat_attachment"] as const;

export const CHAT_ATTACHMENT_TOOL_SET: ReadonlySet<string> = new Set(CHAT_ATTACHMENT_TOOL_NAMES);

export const CHAT_INQUIRY_TOOL_NAMES = ["ask_question", "offer_options"] as const;

export const CHAT_INQUIRY_TOOL_SET: ReadonlySet<string> = new Set(CHAT_INQUIRY_TOOL_NAMES);

export const WORKSPACE_TOOL_NAMES = [
  "read_file",
  "read_media",
  "write_file",
  "edit_file",
  "list_files",
  "search_files",
  "move_path",
  "delete_path",
  "run_command",
  "job_output",
  "job_stop",
  "ping",
  "web_search",
  "web_fetch",
  "download_file",
] as const;

export const WORKSPACE_TOOL_SET: ReadonlySet<string> = new Set(WORKSPACE_TOOL_NAMES);

export const DESKTOP_TOOL_NAMES = [
  "screen_look",
  "screen_act",
  "screen_keys",
  "screen_shot",
  "screen_point",
  "screen_frames",
  "screen_mark",
  "screen_window",
  "screen_wait",
  "open_app",
] as const;

export const DESKTOP_TOOL_SET: ReadonlySet<string> = new Set(DESKTOP_TOOL_NAMES);

/** A permission of its own: copies can be private. */
export const CLIPBOARD_TOOL = "clipboard";

export const WATCH_SCREEN_TOOL = "watch_screen";

/** Offered while Droppy's guide (a built-in skill) is on. Read-only: keys and tokens never reach it. */
export const READ_SETTINGS_TOOL = "read_settings";

/** Never offered to any agent mode. Files, commands and the web are the agent's on purpose (the workspace tools). */
export const FORBIDDEN_AGENT_TOOL_NAMES: readonly string[] = [
  "dom_access",
  "dom_query",
  "evaluate_js",
  "eval_js",
  "read_project_settings",
  "write_project_settings",
  "get_credentials",
  "get_api_key",
  "set_api_key",
  "sql_query",
  "database_write",
];

/** Catches disguised variants (`eval_page`, `get_secret`). */
export const FORBIDDEN_AGENT_TOOL_PATTERN = /(^|_)(eval|xhr|credential|secret|stronghold)(_|$)/i;
