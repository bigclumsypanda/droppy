/**
 * Relative paths resolve against the chat's folder, `~/` against home, absolute ones stay; the result uses the
 * folder's own separator.
 */
export class WorkspacePaths
{
  static resolve(folder: string, home: string, path: string): string
  {
    const trimmed = path.trim();
    const separator = folder.includes("\\") ? "\\" : "/";
    let joined: string;

    if (WorkspacePaths.isAbsolute(trimmed)) {
      joined = trimmed;
    } else if (trimmed === "~" || /^~[\\/]/u.test(trimmed)) {
      joined = `${home}${separator}${trimmed.slice(1)}`;
    } else {
      joined = `${folder}${separator}${trimmed}`;
    }

    return WorkspacePaths.normalize(joined, separator);
  }

  static isAbsolute(path: string): boolean
  {
    return /^[A-Za-z]:[\\/]/u.test(path) || path.startsWith("/") || path.startsWith("\\\\");
  }

  static baseName(path: string): string
  {
    const parts = path.split(/[\\/]/u).filter((part) => part.length > 0);

    return parts[parts.length - 1] ?? path;
  }

  /** With `/`; a path outside `folder` comes back as it is. */
  static relative(folder: string, path: string): string
  {
    const base = WorkspacePaths.normalize(folder, "/").replace(/\/$/u, "");
    const target = WorkspacePaths.normalize(path, "/");

    return target.toLowerCase().startsWith(`${base.toLowerCase()}/`) ? target.slice(base.length + 1) : path;
  }

  private static normalize(path: string, separator: string): string
  {
    const drive = /^([A-Za-z]:)[\\/]/u.exec(path)?.[1] ?? null;
    const unc = path.startsWith("\\\\");
    const rest = drive === null ? path : path.slice(drive.length);
    const parts: string[] = [];

    for (const part of rest.split(/[\\/]+/u)) {
      if (part === "" || part === ".") {
        continue;
      }

      if (part === "..") {
        parts.pop();
      } else {
        parts.push(part);
      }
    }

    const body = parts.join(separator);

    if (drive !== null) {
      return `${drive}${separator}${body}`;
    }

    return unc ? `${separator}${separator}${body}` : `${separator}${body}`;
  }
}
