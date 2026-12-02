/**
 * What a new whiteboard takes of what the current request said on the whiteboard before: what led to the thing that opened it
 * (`led`), only what was said on a whiteboard the request showed nothing on (`leaving`, the agent's own `new_whiteboard`), or
 * nothing (a transcript that ran out of room).
 */
export type WhiteboardCarry = "led" | "leaving" | "none";
