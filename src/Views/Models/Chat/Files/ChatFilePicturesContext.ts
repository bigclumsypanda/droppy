import { createContext } from "react";

import type { ChatFilePictures } from "./Interfaces/ChatFilePictures";

/** Null outside a project: cards then list file names only. */
export const ChatFilePicturesContext = createContext<ChatFilePictures | null>(null);
