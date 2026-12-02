import { createContext } from "react";

import type { WhiteboardWorkspace } from "./WhiteboardWorkspace";

/** Null where there is none (tests, the browser preview). */
export const WhiteboardWorkspaceContext = createContext<WhiteboardWorkspace | null>(null);
