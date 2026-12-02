/** Native paths use either separator; AppShell maps native drop paths through this too. */
export class FileDropNaming
{
  static baseNameOf(path: string): string
  {
    const normalized = path.replaceAll("\\", "/");

    return normalized.slice(normalized.lastIndexOf("/") + 1) || path;
  }
}
