import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

/** A raster at layer quality, or SVG already through the sanitizer. */
export type PlaceableImageSource = Omit<ChatAttachmentSourceRecord, "attachmentId">;
