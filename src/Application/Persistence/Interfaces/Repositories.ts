import type { AgentLibraryRepository } from "./AgentLibraryRepository";
import type { ChatAttachmentSourceRepository } from "./ChatAttachmentSourceRepository";
import type { ChatRepository } from "./ChatRepository";
import type { CompanionPresetRepository } from "./CompanionPresetRepository";
import type { PreferenceRepository } from "./PreferenceRepository";
import type { ProjectRepository } from "./ProjectRepository";
import type { ProviderRepository } from "./ProviderRepository";
import type { SchemaRepository } from "./SchemaRepository";

export interface Repositories
{
  readonly projects: ProjectRepository;
  readonly preferences: PreferenceRepository;
  readonly chat: ChatRepository;
  readonly chatAttachmentSources: ChatAttachmentSourceRepository;
  readonly providers: ProviderRepository;
  readonly agentLibrary: AgentLibraryRepository;
  readonly companionPresets: CompanionPresetRepository;
  readonly schema: SchemaRepository;
}
