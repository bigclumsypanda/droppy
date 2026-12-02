import { createContext } from "react";

import type { ChatQueueParts } from "./Interfaces/ChatQueueParts";

/** null outside a chat page: the composer then sends only. */
export const ChatQueueContext = createContext<ChatQueueParts | null>(null);
