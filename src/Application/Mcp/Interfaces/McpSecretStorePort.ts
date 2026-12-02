/** Only the reference is persisted in project configuration; `has` never returns the secret. */
export interface McpSecretStorePort
{
  read(reference: string): Promise<string | null>;
  has(reference: string): Promise<boolean>;
  write(reference: string, value: string): Promise<void>;
  remove(reference: string): Promise<void>;
}
