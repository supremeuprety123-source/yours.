import { db } from './db';
import { supabase } from './supabase';
import type { TableName } from './types';

/** Every user data table — must match Supabase + Dexie */
export const SYNC_TABLES: TableName[] = [
  'profile',
  'papers',
  'chapters',
  'lessons',
  'revision_history',
  'routines',
  'focus_sessions',
  'categories',
  'transactions',
  'diary_entries',
  'life_notes',
  'exams',
  'mock_scores',
  'day_logs',
'practice_attempts',
];

/** Tables that may not exist yet on older Supabase projects */
const OPTIONAL_TABLES = new Set<TableName>(['mock_scores', 'day_logs', 'practice_attempts']);

/**
 * Columns that actually exist on each Supabase table.
 * Local records always carry `updated_at` (added by store.addRecord/updateRecord)
 * and sometimes `created_at`, but some cloud tables were created without those
 * columns — PostgREST rejected the whole upsert, so exams/categories/focus
 * sessions/revision history silently never synced (0 rows in cloud).
 * Only these columns are ever sent to Supabase. Keep in sync with
 * supabase-setup.sql — if you add a field in types.ts, add it here too.
 */
const TABLE_COLUMNS: Record<TableName, string[]> = {
  profile: ['id', 'name', 'ca_level', 'pin_enabled', 'pin', 'currency_code', 'currency_symbol', 'focus_pomodoro', 'focus_short_break', 'focus_long_break', 'focus_target', 'notifications', 'created_at', 'updated_at'],
  papers: ['id', 'number', 'name', 'level', 'group', 'created_at', 'updated_at'],
  chapters: ['id', 'paper_id', 'name', 'difficulty', 'status', 'completion', 'time_spent', 'revision_count', 'last_revised', 'marks_obtained', 'marks_total', 'notes', 'sort_order', 'confidence', 'phase1_done', 'phase2_done', 'created_at', 'updated_at'],
  lessons: ['id', 'chapter_id', 'name', 'completion', 'time_spent', 'notes', 'sort_order', 'created_at', 'updated_at'],
  revision_history: ['id', 'chapter_id', 'revised_at', 'created_at', 'updated_at'],
  routines: ['id', 'title', 'category', 'start_time', 'end_time', 'linked_subject', 'repeat_type', 'repeat_days', 'repeat_exceptions', 'repeat_until', 'completed_dates', 'date', 'notes', 'plan_tag', 'created_at', 'updated_at'],
  focus_sessions: ['id', 'type', 'duration', 'duration_sec', 'subject', 'date', 'started_at', 'completed_at', 'paper_id', 'chapter_id', 'activity_type', 'created_at', 'updated_at'],
  categories: ['id', 'name', 'type', 'budget', 'created_at', 'updated_at'],
  transactions: ['id', 'type', 'amount', 'currency', 'category', 'description', 'date', 'from_to', 'payment_method', 'notes', 'created_at', 'updated_at'],
  diary_entries: ['id', 'date', 'mood', 'mental_tags', 'performance_rating', 'journal_text', 'learned', 'planned', 'nutrition_log', 'activity_log', 'created_at', 'updated_at'],
  life_notes: ['id', 'title', 'content', 'category', 'tags', 'pinned', 'created_at', 'updated_at'],
  exams: ['id', 'name', 'date', 'marks_obtained', 'marks_total', 'created_at', 'updated_at'],
  mock_scores: ['id', 'date', 'paper', 'score', 'max_score', 'confident_attempts', 'guessed_attempts', 'wrong_guesses', 'notes', 'created_at', 'updated_at'],
  day_logs: ['id', 'date', 'title', 'category', 'start_time', 'end_time', 'duration_min', 'notes', 'routine_id', 'created_at', 'updated_at'],
  practice_attempts: ['id', 'user_id', 'mode', 'level', 'paper_id', 'chapter_id', 'question_count', 'answers', 'score', 'correct_count', 'wrong_count', 'skipped_count', 'duration_seconds', 'started_at', 'submitted_at', 'created_at', 'updated_at'],
};

/** Strip local-only / unknown fields so Supabase never rejects a whole batch over one bad column */
function toCloudRow(table: TableName, rec: Record<string, unknown>): Record<string, unknown> {
  const cols = TABLE_COLUMNS[table];
  const row: Record<string, unknown> = {};
  for (const col of cols) {
    if (rec[col] !== undefined) row[col] = rec[col];
  }
  return row;
}


let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncing = false;
let onSyncStatusChange: ((status: string) => void) | null = null;

export function setSyncCallback(cb: (status: string) => void) {
  onSyncStatusChange = cb;
}

export function isOnline(): boolean {
  return navigator.onLine;
}

export function triggerSync() {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => doSync(), 1200);
}

/** Push all pending local rows + deletes to Supabase */
export async function doSync() {
  if (syncing || !navigator.onLine) return;
  syncing = true;
  onSyncStatusChange?.('syncing');

  try {
    let hasErrors = false;

    for (const table of SYNC_TABLES) {
      try {
        const pending = await db.table(table).where('sync_status').equals('pending').toArray();
        if (pending.length === 0) continue;

        const rows = pending.map((rec: any) => toCloudRow(table, rec));

        const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' });

        if (error) {
          console.error(`[sync] Error upserting ${table}:`, error.message);
          if (OPTIONAL_TABLES.has(table)) {
            console.warn(`[sync] ${table} missing on cloud — run updated SQL`);
          } else {
            hasErrors = true;
          }
        } else {
          for (const rec of pending) {
            await db.table(table).update(rec.id, { sync_status: 'synced' });
          }
          console.log(`[sync] Pushed ${pending.length} → ${table}`);
        }
      } catch (tableErr) {
        console.error(`[sync] Table ${table} push failed:`, tableErr);
        hasErrors = true;
      }
    }

    // Push deletes so other devices drop the same rows
    try {
      const pendingDeletes = await db.deleted_records.where('sync_status').equals('pending').toArray();
      for (const del of pendingDeletes) {
        const { error } = await supabase.from(del.table).delete().eq('id', del.record_id);
        if (error) {
          console.error(`[sync] Error deleting from ${del.table}:`, error.message);
          // Still clear local delete marker if remote row already gone
          if (String(error.message || '').toLowerCase().includes('not find')) {
            await db.deleted_records.delete(del.id);
          } else {
            hasErrors = true;
          }
        } else {
          await db.deleted_records.delete(del.id);
        }
      }
    } catch (delErr) {
      console.error('[sync] Delete push failed:', delErr);
      hasErrors = true;
    }

    onSyncStatusChange?.(hasErrors ? 'error' : 'synced');
  } catch (err) {
    console.error('[sync] Sync error:', err);
    onSyncStatusChange?.('error');
  } finally {
    syncing = false;
  }
}

/**
 * Pull cloud → local.
 * - Upserts newer remote rows
 * - Only removes local rows when remote has data AND an id is missing
 *   (never wipe local when remote returns [] — that often means RLS blocking the anon key)
 */
export async function pullFromCloud(): Promise<boolean> {
  if (!navigator.onLine) return false;
  let anyData = false;

  try {
    onSyncStatusChange?.('syncing');

    for (const table of SYNC_TABLES) {
      try {
        const { data, error } = await supabase.from(table).select('*');

        if (error) {
          if (OPTIONAL_TABLES.has(table)) {
            console.warn(`[sync] ${table} missing on cloud — run updated SQL`);
          } else {
            console.error(`[sync] Error pulling ${table}:`, error.message);
          }
          continue;
        }

        if (!data) continue;

        // CRITICAL: empty remote must NOT delete local rows.
        // With RLS on + no auth session, Supabase returns [] and used to wipe the device.
        if (data.length === 0) {
          console.log(`[sync] ${table}: remote empty (skip delete reconcile)`);
          continue;
        }

        anyData = true;
        const remoteIds = new Set(data.map((row: any) => row.id));

        // Only when we actually received remote rows: drop local synced rows missing remotely
        const localRows = await db.table(table).toArray();
        for (const local of localRows) {
          const status = (local as any).sync_status;
          if (status === 'pending') continue;
          if (!remoteIds.has((local as any).id)) {
            await db.table(table).delete((local as any).id);
          }
        }

        for (const row of data) {
          const existing = await db.table(table).get(row.id);
          const remoteTime = new Date(row.updated_at || row.created_at || row.completed_at || 0).getTime();
          const localTime = existing
            ? new Date(
                (existing as any).updated_at ||
                  (existing as any).created_at ||
                  (existing as any).completed_at ||
                  0
              ).getTime()
            : 0;

          if (existing && (existing as any).sync_status === 'pending' && localTime > remoteTime) {
            continue;
          }

          if (!existing || remoteTime >= localTime) {
            await db.table(table).put({ ...row, sync_status: 'synced' });
          }
        }

        console.log(`[sync] Pulled ${data.length} ← ${table}`);
      } catch (tableErr) {
        console.error(`[sync] Pull ${table} failed:`, tableErr);
      }
    }

    onSyncStatusChange?.('synced');
  } catch (err) {
    console.error('[sync] Pull error:', err);
    onSyncStatusChange?.('error');
  }

  return anyData;
}

/** Full bidirectional sync: pull then push */
export async function fullSync(): Promise<void> {
  if (!navigator.onLine) return;
  // Avoid overlapping full syncs, but allow if stuck
  if (syncing) {
    console.log('[sync] fullSync skipped — already syncing');
    return;
  }
  await pullFromCloud();
  await doSync();
}

/** Force every local row to re-upload (repair tool) */
export async function markAllPending(): Promise<void> {
  for (const table of SYNC_TABLES) {
    try {
      const rows = await db.table(table).toArray();
      for (const row of rows) {
        await db.table(table).update((row as any).id, { sync_status: 'pending' });
      }
    } catch (e) {
      console.error(`[sync] markAllPending ${table}:`, e);
    }
  }
}
