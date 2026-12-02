import { createContext } from "react";

import type { WhiteboardActions } from "./WhiteboardActions";

/** Null: the blocks only copy. */
export const WhiteboardActionsContext = createContext<WhiteboardActions | null>(null);
