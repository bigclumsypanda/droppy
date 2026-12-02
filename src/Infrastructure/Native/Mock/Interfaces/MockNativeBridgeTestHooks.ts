export interface MockNativeBridgeTestHooks
{
  emitFileDrop(paths: readonly string[]): void;
  emitExternalOpen(args: readonly string[], cwd?: string): void;
  putFile(path: string, content: string): void;
  removeFile(path: string): void;
  readFile(path: string): string | undefined;
  readBinaryFile(path: string): Uint8Array | undefined;
  dumpFiles(): Readonly<Record<string, string>>;
}
