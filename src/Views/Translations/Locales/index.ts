/**
 * A new language is a directory mirroring `en/`, exported here; a new namespace needs its file in every language
 * directory.
 */
import { en } from "./en";

export const RESOURCES = { en } as const;

export const NAMESPACES = Object.keys(en) as readonly (keyof typeof en)[];
