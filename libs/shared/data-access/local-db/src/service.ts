import { SQLiteBindValue } from 'expo-sqlite';
import { pick } from 'lodash-es';
import { clearLocalDb, getLocalDbGeneration, readLocalDb, writeLocalDb } from './database';
import { LocalChat, LocalChatListItem, LocalChatSummary, LocalFolder, LocalProfile, localProfileKeys } from './types';

// NOTE: A proxy sign-in page can answer 200 with HTML instead of JSON; records without an `id` are skipped.
const hasId = (record: unknown): record is { id: string } =>
  typeof (record as { id?: unknown } | null)?.id === 'string';

class LocalDbService {
  public getGeneration(): number {
    return getLocalDbGeneration();
  }

  public clear(): Promise<void> {
    return clearLocalDb();
  }

  public upsertChatListItems(response: Array<LocalChatListItem>, generation: number): Promise<void> {
    const items = Array.isArray(response) ? response.filter(hasId) : [];

    return writeLocalDb(
      'upsertChatListItems',
      async (db) => {
        const statement = await db.prepareAsync(
          `INSERT INTO chats (id, title, folder_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET
            title = excluded.title,
            created_at = excluded.created_at,
            updated_at = excluded.updated_at,
            folder_id = CASE WHEN ? THEN excluded.folder_id ELSE chats.folder_id END
          WHERE excluded.updated_at >= chats.updated_at`,
        );

        try {
          for (const item of items) {
            await statement.executeAsync(
              item.id,
              item.title,
              item.folder_id ?? null,
              item.created_at,
              item.updated_at,
              item.folder_id !== undefined,
            );
          }
        } finally {
          await statement.finalizeAsync();
        }
      },
      generation,
    );
  }

  public setPinnedChatIds(ids: Array<string>, generation: number): Promise<void> {
    return writeLocalDb(
      'setPinnedChatIds',
      async (db) => {
        await db.runAsync('UPDATE chats SET pinned = id IN (SELECT value FROM json_each(?))', JSON.stringify(ids));
      },
      generation,
    );
  }

  public async upsertChat(chat: LocalChat, generation: number): Promise<void> {
    if (!hasId(chat)) {
      return;
    }

    return writeLocalDb(
      'upsertChat',
      async (db) => {
        // NOTE: Not INSERT OR REPLACE: it deletes the row and cascades to chat_contents.
        // NOTE: An older response (out of order) is skipped; updated_at keeps the newest version seen.
        const { changes } = await db.runAsync(
          `INSERT INTO chats (id, title, folder_id, pinned, created_at, updated_at, content_updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET
            title = excluded.title,
            folder_id = excluded.folder_id,
            pinned = excluded.pinned,
            created_at = excluded.created_at,
            updated_at = MAX(chats.updated_at, excluded.updated_at),
            content_updated_at = excluded.content_updated_at
          WHERE chats.content_updated_at IS NULL OR excluded.content_updated_at >= chats.content_updated_at`,
          chat.id,
          chat.title,
          chat.folder_id,
          chat.pinned ?? false,
          chat.created_at,
          chat.updated_at,
          chat.updated_at,
        );

        if (!changes) {
          return;
        }

        await db.runAsync(
          'INSERT INTO chat_contents (chat_id, data) VALUES (?, ?) ON CONFLICT (chat_id) DO UPDATE SET data = excluded.data',
          chat.id,
          JSON.stringify(chat),
        );
      },
      generation,
    );
  }

  // NOTE: Older builds stored opened archived chats. Restore does not advance updated_at,
  // so the normal sync would skip their saved content.
  public unarchiveAllChats(generation: number): Promise<void> {
    return writeLocalDb(
      'unarchiveAllChats',
      async (db) => {
        await db.runAsync(
          `UPDATE chat_contents SET data = json_set(data, '$.archived', json('false'))
          WHERE json_extract(data, '$.archived') = 1`,
        );
      },
      generation,
    );
  }

  public deleteChat(id: string, generation: number): Promise<void> {
    return writeLocalDb(
      'deleteChat',
      async (db) => {
        await db.runAsync('DELETE FROM chats WHERE id = ?', id);
      },
      generation,
    );
  }

  public deleteAllChats(generation: number): Promise<void> {
    return writeLocalDb(
      'deleteAllChats',
      async (db) => {
        await db.runAsync('DELETE FROM chats');
      },
      generation,
    );
  }

  // NOTE: Also deletes the subfolders and the chats in all of them, as the backend does.
  public deleteFolder(id: string, generation: number): Promise<void> {
    return writeLocalDb(
      'deleteFolder',
      async (db) => {
        const rows = await db.getAllAsync<{ id: string }>(
          `WITH RECURSIVE subtree(id) AS (
            SELECT ?
            UNION SELECT folders.id FROM folders JOIN subtree ON json_extract(folders.data, '$.parent_id') = subtree.id
          )
          SELECT id FROM subtree`,
          id,
        );
        const ids = JSON.stringify(rows.map((row) => row.id));

        await db.runAsync('DELETE FROM chats WHERE folder_id IN (SELECT value FROM json_each(?))', ids);
        await db.runAsync('DELETE FROM folders WHERE id IN (SELECT value FROM json_each(?))', ids);
      },
      generation,
    );
  }

  // NOTE: Chats created after maxCreatedAt (written after the list was fetched) are kept.
  public async deleteChatsNotIn(ids: Array<string>, maxCreatedAt: number, generation: number): Promise<number> {
    let deletedCount = 0;

    await writeLocalDb(
      'deleteChatsNotIn',
      async (db) => {
        const { changes } = await db.runAsync(
          'DELETE FROM chats WHERE id NOT IN (SELECT value FROM json_each(?)) AND created_at <= ?',
          JSON.stringify(ids),
          maxCreatedAt,
        );
        deletedCount = changes;
      },
      generation,
    );

    return deletedCount;
  }

  public getStaleChatIds(): Promise<Array<string>> {
    return readLocalDb('getStaleChatIds', [], async (db) => {
      const rows = await db.getAllAsync<{ id: string }>(
        `SELECT id FROM chats WHERE content_updated_at IS NULL OR content_updated_at < updated_at
        ORDER BY updated_at DESC`,
      );

      return rows.map((row) => row.id);
    });
  }

  // NOTE: Main file only, the WAL file is not counted.
  public getSizeInBytes(): Promise<number> {
    return readLocalDb('getSizeInBytes', 0, async (db) => {
      const row = await db.getFirstAsync<{ size: number }>(
        'SELECT page_count * page_size AS size FROM pragma_page_count(), pragma_page_size()',
      );

      return row?.size ?? 0;
    });
  }

  // NOTE: `folderId: null` selects the chats outside any folder, as the server's default chat list does.
  public getChats(
    filter: { folderId?: string | null; pinned?: boolean; page?: number; perPage?: number } = {},
  ): Promise<Array<LocalChatSummary>> {
    return readLocalDb('getChats', [], async (db) => {
      const conditions: Array<string> = [];
      const params: Array<SQLiteBindValue> = [];

      if (filter.folderId === null) {
        conditions.push('folder_id IS NULL');
      } else if (filter.folderId !== undefined) {
        conditions.push('folder_id = ?');
        params.push(filter.folderId);
      }

      if (filter.pinned !== undefined) {
        conditions.push('pinned = ?');
        params.push(filter.pinned);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const { page, perPage } = filter;
      const limit = page && perPage ? 'LIMIT ? OFFSET ?' : '';

      if (page && perPage) {
        params.push(perPage, (page - 1) * perPage);
      }

      const rows = await db.getAllAsync<Omit<LocalChatSummary, 'pinned'> & { pinned: number }>(
        `SELECT id, title, folder_id, pinned, created_at, updated_at, content_updated_at
        FROM chats ${where} ORDER BY updated_at DESC ${limit}`,
        params,
      );

      return rows.map((row) => ({ ...row, pinned: Boolean(row.pinned) }));
    });
  }

  // NOTE: Row title/folder/pin win over the JSON; updated_at stays the content version for staleness checks.
  public getChat(id: string): Promise<LocalChat | null> {
    return readLocalDb('getChat', null, async (db) => {
      const row = await db.getFirstAsync<
        Pick<LocalChat, 'title' | 'folder_id'> & {
          pinned: number;
          data: string;
        }
      >(
        `SELECT chats.title, chats.folder_id, chats.pinned, chat_contents.data
        FROM chat_contents JOIN chats ON chats.id = chat_contents.chat_id
        WHERE chat_contents.chat_id = ?`,
        id,
      );

      if (!row) {
        return null;
      }

      const { data, ...columns } = row;

      return { ...(JSON.parse(data) as LocalChat), ...columns, pinned: Boolean(columns.pinned) };
    });
  }

  public async replaceFolders(response: Array<LocalFolder>, generation: number): Promise<void> {
    // NOTE: Not a folder list: the stored folders are kept rather than replaced with nothing.
    if (!Array.isArray(response)) {
      return;
    }

    const folders = response.filter(hasId);

    return writeLocalDb(
      'replaceFolders',
      async (db) => {
        await db.execAsync('DELETE FROM folders');

        for (const folder of folders) {
          await db.runAsync(
            'INSERT OR REPLACE INTO folders (id, data) VALUES (?, ?)',
            folder.id,
            JSON.stringify(folder),
          );
        }
      },
      generation,
    );
  }

  public getFolders(): Promise<Array<LocalFolder>> {
    return readLocalDb('getFolders', [], async (db) => {
      const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM folders');

      return rows.map((row) => JSON.parse(row.data) as LocalFolder);
    });
  }

  // NOTE: Whitelisted keys: the sign-in response also carries the token.
  public async saveProfile(profile: LocalProfile, generation: number): Promise<void> {
    if (!hasId(profile)) {
      return;
    }

    return writeLocalDb(
      'saveProfile',
      async (db) => {
        await db.execAsync('DELETE FROM profile');
        await db.runAsync(
          'INSERT INTO profile (id, data) VALUES (?, ?)',
          profile.id,
          JSON.stringify(pick(profile, localProfileKeys)),
        );
      },
      generation,
    );
  }

  public getProfile(): Promise<LocalProfile | null> {
    return readLocalDb('getProfile', null, async (db) => {
      const row = await db.getFirstAsync<{ data: string }>('SELECT data FROM profile');

      return row ? (JSON.parse(row.data) as LocalProfile) : null;
    });
  }
}

export const localDbService = new LocalDbService();
