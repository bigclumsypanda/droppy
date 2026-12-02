import type { FileDropInput } from "@/Application/Projects/Files/Drop/Interfaces/FileDropInput";
import type { FileDropClassification } from "@/Application/Projects/Files/Drop/Types/FileDropClassification";

export interface ClassifiedFileDrop extends FileDropInput
{
  readonly classification: FileDropClassification;
}
