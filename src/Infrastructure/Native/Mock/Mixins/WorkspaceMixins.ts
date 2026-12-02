import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

const HOME = "/home/user";

/** By absolute path; folders are implied by the paths under them, or made empty. */
const disks = new WeakMap<MockNativeBridge, Map<string, Uint8Array | "dir">>();

function disk(bridge: MockNativeBridge): Map<string, Uint8Array | "dir">
{
  let files = disks.get(bridge);

  if (files === undefined) {
    files = new Map([[HOME, "dir"]]);
    disks.set(bridge, files);
  }

  return files;
}

function under(folder: string, path: string): string | null
{
  const prefix = folder.endsWith("/") ? folder : `${folder}/`;

  return path.startsWith(prefix) ? path.slice(prefix.length) : null;
}

function isFolder(files: Map<string, Uint8Array | "dir">, path: string): boolean
{
  return files.get(path) === "dir" || [...files.keys()].some((key) => under(path, key) !== null);
}

/** Files kept in memory; commands and local servers do not run. */
export const workspaceMockMethods: ThisType<MockNativeBridge> & WorkspacePort = {
  homeFolder(this: MockNativeBridge)
  {
    return Promise.resolve(HOME);
  },

  scratchFolder(this: MockNativeBridge)
  {
    return Promise.resolve(`${HOME}/.droppy-scratch`);
  },

  listFolder(this: MockNativeBridge, path, options = {})
  {
    const files = disk(this);
    const depth = options.depth ?? 1;
    const seen = new Map<string, "file" | "dir">();

    for (const [key, value] of files) {
      const rest = under(path, key);

      if (rest === null) {
        continue;
      }

      const parts = rest.split("/");

      for (let level = 1; level <= Math.min(depth, parts.length); level += 1) {
        const isLeaf = level === parts.length;
        seen.set(parts.slice(0, level).join("/"), isLeaf && value !== "dir" ? "file" : "dir");
      }
    }

    const entries = [...seen].sort(([a], [b]) => a.localeCompare(b)).map(([entry, kind]) => {
      const value = files.get(`${path}/${entry}`);

      return { path: entry, kind, size: value !== undefined && value !== "dir" ? value.length : 0, modified: null };
    });

    return Promise.resolve({ entries, truncated: false });
  },

  readWorkspaceText(this: MockNativeBridge, path)
  {
    const value = disk(this).get(path);

    if (value === undefined || value === "dir") {
      return Promise.reject(new Error(`cannot read '${path}'`));
    }

    return Promise.resolve({ content: new TextDecoder().decode(value), size: value.length, binary: false });
  },

  readWorkspaceBytes(this: MockNativeBridge, path)
  {
    const value = disk(this).get(path);

    return value !== undefined && value !== "dir" ? Promise.resolve(value) : Promise.reject(new Error(`cannot read '${path}'`));
  },

  readMedia(this: MockNativeBridge, request)
  {
    return Promise.reject(new Error(`audio and video are read by the desktop app, not in the browser preview ('${request.path}')`));
  },

  writeWorkspaceBytes(this: MockNativeBridge, path, bytes)
  {
    disk(this).set(path, bytes);

    return Promise.resolve(bytes.length);
  },

  makeFolder(this: MockNativeBridge, path)
  {
    disk(this).set(path, "dir");

    return Promise.resolve();
  },

  movePath(this: MockNativeBridge, from, to)
  {
    const files = disk(this);

    for (const [key, value] of [...files]) {
      const rest = key === from ? "" : under(from, key);

      if (rest !== null) {
        files.delete(key);
        files.set(rest === "" ? to : `${to}/${rest}`, value);
      }
    }

    return Promise.resolve();
  },

  trashPath(this: MockNativeBridge, path)
  {
    const files = disk(this);

    for (const key of [...files.keys()]) {
      if (key === path || under(path, key) !== null) {
        files.delete(key);
      }
    }

    return Promise.resolve();
  },

  pathInfo(this: MockNativeBridge, path)
  {
    const files = disk(this);
    const value = files.get(path);

    if (value !== undefined && value !== "dir") {
      return Promise.resolve({ exists: true, kind: "file", size: value.length });
    }

    return Promise.resolve(isFolder(files, path) ? { exists: true, kind: "dir", size: 0 } : { exists: false, kind: null, size: 0 });
  },

  searchFiles(this: MockNativeBridge, path, pattern, options = {})
  {
    const regex = new RegExp(pattern, options.ignoreCase === true ? "iu" : "u");
    const matches: { path: string; line: number; text: string }[] = [];

    for (const [key, value] of disk(this)) {
      const rest = under(path, key);

      if (rest === null || value === undefined || value === "dir") {
        continue;
      }

      new TextDecoder().decode(value).split("\n").forEach((text, index) => {
        if (regex.test(text)) {
          matches.push({ path: rest, line: index + 1, text: text.trim() });
        }
      });
    }

    return Promise.resolve({ matches, truncated: false });
  },

  runCommand(this: MockNativeBridge)
  {
    return Promise.resolve({ exitCode: null, output: "commands do not run in the browser preview", timedOut: false, cancelled: false, omittedBytes: 0, detached: null });
  },

  cancelCommand(this: MockNativeBridge)
  {
    return Promise.resolve(false);
  },

  detachCommand(this: MockNativeBridge)
  {
    return Promise.resolve(false);
  },

  startJob(this: MockNativeBridge)
  {
    return Promise.reject(new Error("commands do not run in the browser preview"));
  },

  readJob(this: MockNativeBridge, id)
  {
    return Promise.reject(new Error(`no background job '${id}'`));
  },

  stopJob(this: MockNativeBridge)
  {
    return Promise.resolve(false);
  },

  pickFolder(this: MockNativeBridge)
  {
    return Promise.resolve(null);
  },

  openPath(this: MockNativeBridge)
  {
    return Promise.resolve();
  },

  webFetch(this: MockNativeBridge, url, init = {})
  {
    return globalThis.fetch(url, { method: init.method ?? "GET", headers: init.headers, body: init.body ?? null, signal: init.signal ?? null });
  },

  startLocalServer(this: MockNativeBridge)
  {
    return Promise.reject(new Error("local MCP servers do not run in the browser preview"));
  },

  sendToLocalServer(this: MockNativeBridge)
  {
    return Promise.reject(new Error("local MCP servers do not run in the browser preview"));
  },

  stopLocalServer(this: MockNativeBridge)
  {
    return Promise.resolve();
  },

  findPrograms(this: MockNativeBridge, names: readonly string[])
  {
    return Promise.resolve(Object.fromEntries(names.map((name) => [name, null])));
  },
};
