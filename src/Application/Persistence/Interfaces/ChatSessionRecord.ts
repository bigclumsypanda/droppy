export interface ChatSessionRecord
{
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly projectId: string | null;
  /** JSON envelope with the last known labels for deleted-scope threads. */
  readonly archivedScope: string | null;
  /** Null: the companion of the Droppy page. */
  readonly companionPresetId: string | null;
}
