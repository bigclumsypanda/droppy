/**
 * Percentages of their group: list and properties of the window's width, chat of the center column's height, chats
 * with no project of the sidebar's height. A missing or unreadable size falls back to its default.
 */
export interface WorkspaceLayoutPreference
{
  readonly listSize?: number;
  readonly propertiesSize?: number;
  readonly chatSize?: number;
  readonly sidebarChatsShare?: number;
  readonly inspectorFolded?: readonly string[];
  readonly inspectorHeights?: Readonly<Record<string, number>>;
}
