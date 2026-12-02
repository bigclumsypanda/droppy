import type { SqlRow } from "@/Application/Ports/Types/SqlRow";

import { PROJECT_COLUMNS } from "../Config/ProjectColumns";
import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { ProjectRecord } from "../Interfaces/ProjectRecord";
import type { ProjectRepository as ProjectRepositoryContract } from "../Interfaces/ProjectRepository";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { SqlRowReader } from "../Models/SqlRowReader";

export class ProjectRepository implements ProjectRepositoryContract
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  async list(): Promise<readonly ProjectRecord[]>
  {
    this.context.assertUsable();

    try {
      const rows = await this.context.port.select(`SELECT ${PROJECT_COLUMNS} FROM projects ORDER BY position IS NULL, position, created_at DESC, name`, []);

      return rows.map((row) => ProjectRepository.toRecord(row));
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async get(id: string): Promise<ProjectRecord | null>
  {
    this.context.assertUsable();

    try {
      const rows = await this.context.port.select(`SELECT ${PROJECT_COLUMNS} FROM projects WHERE id = ?`, [id]);

      return rows.length === 0 ? null : ProjectRepository.toRecord(rows[0]!);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async insert(record: ProjectRecord): Promise<void>
  {
    this.context.assertWritable();

    try {
      await this.context.port.execute(`INSERT INTO projects (${PROJECT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        record.id,
        record.name,
        record.createdAt,
        record.updatedAt,
        record.openedAt,
        record.revision,
        record.agentConfiguration,
        record.files,
        record.coverFileId,
        record.folder,
        record.runtime,
      ]);

      this.context.onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async update(record: ProjectRecord, expectedRevision: number): Promise<boolean>
  {
    this.context.assertWritable();

    try {
      const result = await this.context.port.execute(
        `UPDATE projects SET name = ?, updated_at = ?, revision = ?, agent_configuration = ?, files = ?, cover_file_id = ?, folder = ? WHERE id = ? AND revision = ?`,
        [record.name, record.updatedAt, record.revision, record.agentConfiguration, record.files, record.coverFileId, record.folder, record.id, expectedRevision],
      );

      const written = result.rowsAffected === 1;

      if (written) {
        this.context.onChanged();
      }

      return written;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async markOpened(id: string, at: string): Promise<void>
  {
    this.context.assertWritable();

    try {
      await this.context.port.execute(`UPDATE projects SET opened_at = ? WHERE id = ?`, [at, id]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  /** Those not named keep their order after them. */
  async reorder(ids: readonly string[]): Promise<void>
  {
    this.context.assertWritable();

    try {
      await this.context.port.runTransaction(ids.map((id, position) => ({ sql: `UPDATE projects SET position = ? WHERE id = ?`, params: [position, id] })));
      this.context.onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  /** Also deletes its chats (messages, tool events and pictures): nothing could open them any more. */
  async remove(id: string): Promise<void>
  {
    this.context.assertWritable();

    const chats = `SELECT id FROM chat_sessions WHERE project_id = ?`;

    try {
      await this.context.port.runTransaction([
        { sql: `DELETE FROM chat_tool_events WHERE message_id IN (SELECT id FROM chat_messages WHERE session_id IN (${chats}))`, params: [id] },
        { sql: `DELETE FROM chat_messages WHERE session_id IN (${chats})`, params: [id] },
        { sql: `DELETE FROM chat_attachment_sources WHERE session_id IN (${chats})`, params: [id] },
        { sql: `DELETE FROM companion_presets WHERE id IN (${chats})`, params: [id] },
        { sql: `DELETE FROM chat_sessions WHERE project_id = ?`, params: [id] },
        { sql: `DELETE FROM projects WHERE id = ?`, params: [id] },
      ], { compact: true });

      this.context.onChanged();
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async fileLists(): Promise<readonly string[]>
  {
    this.context.assertUsable();

    try {
      const rows = await this.context.port.select(`SELECT files FROM projects`, []);

      return rows.map((row) => SqlRowReader.requiredText(row["files"], "files"));
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  private static toRecord(row: SqlRow): ProjectRecord
  {
    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      name: SqlRowReader.requiredText(row["name"], "name"),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
      updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
      openedAt: SqlRowReader.text(row["opened_at"]),
      revision: SqlRowReader.integer(row["revision"]) ?? 0,
      agentConfiguration: SqlRowReader.requiredText(row["agent_configuration"], "agent_configuration"),
      files: SqlRowReader.requiredText(row["files"], "files"),
      coverFileId: SqlRowReader.text(row["cover_file_id"]),
      folder: SqlRowReader.text(row["folder"]),
      runtime: SqlRowReader.text(row["runtime"]) ?? "pi",
    };
  }
}
