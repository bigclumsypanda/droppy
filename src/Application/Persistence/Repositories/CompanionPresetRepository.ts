import { CUSTOM_COMPANION_PRESET } from "@/Application/Preferences/Config/CompanionPresetConfig";

import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { CompanionPresetRecord } from "../Interfaces/CompanionPresetRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { SqlRowReader } from "../Models/SqlRowReader";

/** Opaque JSON documents; `CompanionPresetCodec` owns their shape. A chat's own row goes with the chat (`ChatRepository`). */
export class CompanionPresetRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async binding(chatId: string): Promise<string | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT companion_preset_id FROM chat_sessions WHERE id = ?`, [chatId]);

      return rows.length > 0 ? SqlRowReader.text(rows[0]!["companion_preset_id"]) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async bind(chatId: string, presetId: string | null): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`UPDATE chat_sessions SET companion_preset_id = ? WHERE id = ?`, [presetId, chatId]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async own(chatId: string): Promise<CompanionPresetRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT id, name, look, persona, created_at, updated_at FROM companion_presets WHERE id = ?`, [chatId]);
      const row = rows[0];

      return row === undefined ? null : {
        id: SqlRowReader.requiredText(row["id"], "id"),
        name: SqlRowReader.requiredText(row["name"], "name"),
        look: SqlRowReader.requiredText(row["look"], "look"),
        persona: SqlRowReader.requiredText(row["persona"], "persona"),
        createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
        updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
      };
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async keepOwn(record: CompanionPresetRecord): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.runTransaction([
        {
          sql: `INSERT INTO companion_presets (id, name, look, persona, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET name = excluded.name, look = excluded.look, persona = excluded.persona, updated_at = excluded.updated_at`,
          params: [record.id, record.name, record.look, record.persona, record.createdAt, record.updatedAt],
        },
        { sql: `UPDATE chat_sessions SET companion_preset_id = ? WHERE id = ?`, params: [CUSTOM_COMPANION_PRESET, record.id] },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
