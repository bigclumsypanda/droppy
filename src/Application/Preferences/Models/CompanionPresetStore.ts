import type { CompanionPresetRepository } from "@/Application/Persistence/Interfaces/CompanionPresetRepository";

import { BUILT_IN_COMPANION_PRESETS, CUSTOM_COMPANION_PRESET } from "../Config/CompanionPresetConfig";
import type { CompanionLook } from "../Interfaces/CompanionLook";
import type { CompanionPersona } from "../Interfaces/CompanionPersona";
import type { CompanionPreset } from "../Interfaces/CompanionPreset";
import type { CompanionWorn } from "../Interfaces/CompanionWorn";
import { CompanionPresetCodec } from "./CompanionPresetCodec";

/**
 * Which companion each chat wears, one chat id at a time: the Droppy page's (no preset), a built-in preset, or the
 * chat's own, which every change to a worn preset goes into; a chat whose preset is gone wears the Droppy page's. A new
 * chat not kept yet (`null`) wears what the user picked last (`follow`) unless something else is chosen for it, and
 * takes that when `adopt` gives it the chat's id. Writes reach the database first, so memory never claims what was not
 * stored.
 */
export class CompanionPresetStore
{
  private readonly repository: CompanionPresetRepository;
  private readonly listeners = new Set<() => void>();
  private readonly byChat = new Map<string, { readonly binding: string | null; readonly own: CompanionPreset | null }>();
  private readonly reading = new Map<string, Promise<void>>();
  /** Null: nothing chosen for the new chat, it wears the user's last pick. */
  private pending: { readonly binding: string | null; readonly own: CompanionPreset | null } | null = null;
  private preferred: () => string | null = () => null;
  private revisionValue = 0;

  constructor(repository: CompanionPresetRepository)
  {
    this.repository = repository;
  }

  /** A cheap `useSyncExternalStore` snapshot. */
  get revision(): number
  {
    return this.revisionValue;
  }

  get presets(): readonly CompanionPreset[]
  {
    return BUILT_IN_COMPANION_PRESETS;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  /** What the user picked last, read whenever a new chat needs it (the speech settings' `companionPreset`). */
  follow(preferred: () => string | null): void
  {
    this.preferred = preferred;
  }

  /** Null: the Droppy page's companion (or a chat not read yet; `watch` reads it). */
  presetOf(chatId: string | null): CompanionPreset | null
  {
    const { binding, own } = this.entry(chatId);

    return binding === CUSTOM_COMPANION_PRESET ? own : (BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === binding) ?? null);
  }

  ownOf(chatId: string | null): CompanionPreset | null
  {
    return this.entry(chatId).own;
  }

  /** Reads the chat's binding and its own preset once; later calls wait for the same read. */
  watch(chatId: string): Promise<void>
  {
    if (this.byChat.has(chatId)) {
      return Promise.resolve();
    }

    let pending = this.reading.get(chatId);

    if (pending === undefined) {
      pending = this.readChat(chatId);
      this.reading.set(chatId, pending);
    }

    return pending;
  }

  worn(chatId: string | null, fallback: Omit<CompanionWorn, "presetId">): CompanionWorn
  {
    const preset = this.presetOf(chatId);

    return preset === null ? { presetId: null, ...fallback } : { presetId: preset.id, look: preset.look, persona: preset.persona };
  }

  /** For a turn: waits for the chat's binding, so a chat never speaks as another chat's companion. */
  async personaOf(chatId: string, fallback: CompanionPersona): Promise<CompanionPersona>
  {
    await this.watch(chatId);

    return this.presetOf(chatId)?.persona ?? fallback;
  }

  /** `presetId`: a built-in preset's, `CUSTOM_COMPANION_PRESET` for the chat's own, null for the Droppy page's. */
  async wear(chatId: string | null, presetId: string | null): Promise<void>
  {
    const own = this.entry(chatId).own;

    if (presetId !== null && (presetId === CUSTOM_COMPANION_PRESET ? own === null : !BUILT_IN_COMPANION_PRESETS.some((preset) => preset.id === presetId))) {
      throw new Error(`no companion preset '${presetId}'`);
    }

    if (chatId !== null) {
      await this.repository.bind(chatId, presetId);
    }

    this.put(chatId, { binding: presetId, own });
  }

  /** Becomes the chat's own preset, replacing the one it had, and the chat wears it. `from` names it. */
  async keepOwn(chatId: string | null, look: CompanionLook, persona: CompanionPersona, from: string): Promise<void>
  {
    const own: CompanionPreset = { id: chatId ?? "", name: from, look, persona: CompanionPresetCodec.persona(persona) };

    if (chatId !== null) {
      await this.repository.keepOwn(CompanionPresetCodec.encode(own, new Date().toISOString()));
    }

    this.put(chatId, { binding: CUSTOM_COMPANION_PRESET, own });
  }

  /**
   * The new chat was kept as `chatId`: what was chosen for it is now its own. Called the moment its row exists, before
   * its first turn reads the persona, so memory answers at once and the writes follow.
   */
  adopt(chatId: string): void
  {
    const chosen = this.entry(null);

    this.pending = null;

    if (chosen.binding === null && chosen.own === null) {
      return;
    }

    const own = chosen.own === null ? null : { ...chosen.own, id: chatId };

    this.byChat.set(chatId, { binding: chosen.binding, own });
    this.changed();
    void this.keepAdopted(chatId, chosen.binding, own).catch((error: unknown) => console.warn("[droppy] a new chat's companion preset could not be kept", error));
  }

  private async keepAdopted(chatId: string, binding: string | null, own: CompanionPreset | null): Promise<void>
  {
    if (own !== null) {
      await this.repository.keepOwn(CompanionPresetCodec.encode(own, new Date().toISOString()));
    }

    if (binding !== CUSTOM_COMPANION_PRESET) {
      await this.repository.bind(chatId, binding);
    }
  }

  /** The new chat's own choice is forgotten (another chat was opened instead): a new chat wears the user's last pick. */
  forgetNewChat(): void
  {
    if (this.pending !== null) {
      this.pending = null;
      this.changed();
    }
  }

  private entry(chatId: string | null): { readonly binding: string | null; readonly own: CompanionPreset | null }
  {
    if (chatId === null) {
      return this.pending ?? { binding: this.preferred(), own: null };
    }

    return this.byChat.get(chatId) ?? { binding: null, own: null };
  }

  private put(chatId: string | null, entry: { readonly binding: string | null; readonly own: CompanionPreset | null }): void
  {
    if (chatId === null) {
      this.pending = entry;
    } else {
      this.byChat.set(chatId, entry);
    }

    this.changed();
  }

  private async readChat(chatId: string): Promise<void>
  {
    try {
      const [binding, own] = await Promise.all([this.repository.binding(chatId), this.repository.own(chatId)]);

      // A turn may have started on a chat adopted meanwhile: what memory holds wins.
      if (!this.byChat.has(chatId)) {
        this.byChat.set(chatId, { binding, own: own === null ? null : CompanionPresetCodec.decode(own) });
      }
    } catch (error) {
      console.warn("[droppy] a chat's companion preset could not be read", error);

      if (!this.byChat.has(chatId)) {
        this.byChat.set(chatId, { binding: null, own: null });
      }
    } finally {
      this.reading.delete(chatId);
    }

    this.changed();
  }

  private changed(): void
  {
    this.revisionValue += 1;

    for (const listener of this.listeners) {
      listener();
    }
  }
}
