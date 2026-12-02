import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import { ProjectLibraryService } from "@/Application/Projects/Library/Models/ProjectLibraryService";
import { ProjectRecordCodec } from "@/Application/Projects/Library/Models/ProjectRecordCodec";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { OpenProjectState } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectState";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

let created = 0;

export function projectFile(name = "Site"): ProjectFile
{
  created += 1;

  return {
    id: `project-${created}-${crypto.randomUUID()}` as ProjectId,
    name,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    agentConfiguration: ProjectRecordCodec.emptyAgentConfiguration(),
    files: [],
    coverFileId: null,
    folder: null,
  };
}

export async function projectLibrary(bridge: MockNativeBridge = new MockNativeBridge()): Promise<ProjectLibraryService & { readonly bridge: MockNativeBridge }>
{
  const persistence = DatabaseServiceFactory.create(bridge);

  await persistence.init();

  return Object.assign(new ProjectLibraryService(persistence.projects), { bridge });
}

export async function openProject(input: { readonly name?: string; readonly bridge?: MockNativeBridge } = {}): Promise<OpenProjectFileService & { readonly bridge: MockNativeBridge }>
{
  const library = await projectLibrary(input.bridge);

  await library.create(input.name ?? "Site");

  return Object.assign(library.active, { bridge: library.bridge });
}

export async function openFileLibrary(
  name = "Files",
  stored?: (sha256s: readonly string[]) => void,
  bridge?: MockNativeBridge,
): Promise<{ readonly projectFiles: OpenProjectFileService & { readonly bridge: MockNativeBridge }; readonly service: WorkspaceFileService }>
{
  const projectFiles = await openProject(bridge === undefined ? { name } : { name, bridge });
  const accessor = projectFiles.accessor();

  if (accessor === null) {
    throw new Error("the fixture project did not open");
  }

  return { projectFiles, service: new WorkspaceFileService(accessor, projectFiles.bridge, stored) };
}

/** The live view agents read (`coordinator()`), fixed on `project`. */
export function projectState(project: ProjectFile, revision = 1): OpenProjectState & { readonly reads: number }
{
  let reads = 0;

  return {
    revision,
    state: project,
    get reads(): number
    {
      return reads;
    },
    markExternalRead: () => {
      reads += 1;
    },
  };
}
