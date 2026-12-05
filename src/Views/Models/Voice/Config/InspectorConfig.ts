import type { WhiteboardCallState } from "../Types/WhiteboardCallState";

/** Every other state reads as still connecting. */
export const INSPECTOR_SERVER_STATES: Readonly<Partial<Record<string, WhiteboardCallState>>> = { connected: "done", error: "failed" };

export const INSPECTOR_CLOCK_MS = 1000;

export const INSPECTOR_LIST_HEIGHT = { min: 48, max: 720, fallback: 168, step: 24 } as const;
