import type { WhiteboardCallState } from "../Types/WhiteboardCallState";

/** Every other state reads as still connecting. */
export const INSPECTOR_SERVER_STATES: Readonly<Partial<Record<string, WhiteboardCallState>>> = { connected: "done", error: "failed" };

export const INSPECTOR_CLOCK_MS = 1000;
