import type { Repositories } from "../Interfaces/Repositories";
import type { RepositoriesConfig } from "../Interfaces/RepositoriesConfig";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { AgentLibraryRepository } from "./AgentLibraryRepository";
import { ChatAttachmentSourceRepository } from "./ChatAttachmentSourceRepository";
import { ChatRepository } from "./ChatRepository";
import { CompanionPresetRepository } from "./CompanionPresetRepository";
import { PreferenceRepository } from "./PreferenceRepository";
import { ProjectRepository } from "./ProjectRepository";
import { ProviderRepository } from "./ProviderRepository";
import { SchemaRepository } from "./SchemaRepository";

export class RepositoriesFactory
{
  static create(config: RepositoriesConfig): Repositories
  {
    const context: RepositoryContext = {
      port: config.port,
      assertUsable: config.guards.assertUsable,
      assertWritable: config.guards.assertWritable,
      onChanged: config.onChanged ?? (() => undefined),
    };

    return {
      projects: new ProjectRepository(context),
      preferences: new PreferenceRepository(context),
      chat: new ChatRepository(context),
      chatAttachmentSources: new ChatAttachmentSourceRepository(context),
      providers: new ProviderRepository(context),
      agentLibrary: new AgentLibraryRepository(context),
      companionPresets: new CompanionPresetRepository(context),
      schema: new SchemaRepository(context),
    };
  }
}
