import type { FileStorePort } from "@/Application/Ports/Interfaces/FileStorePort";

export type WorkspaceFilePort = Pick<FileStorePort, "stagePickedFiles" | "stageDroppedFiles" | "stageFileBytes" | "readStoredFile" | "exportStoredFile">;
