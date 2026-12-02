/** Matches Pi's `TextContent`/`ImageContent`, so the runner forwards it without conversion. */
export type DroppyToolContentBlock = { readonly type: "text"; readonly text: string } | { readonly type: "image"; readonly mimeType: string; readonly data: string };
