import { db } from './db';
import { addRecord } from './store';
import { FOUNDATION_EXAMS_JAN_2027 } from './revisionPlan';

/**
 * Ensures the 4 official CA Foundation Jan 2027 exam dates exist locally
 * (Settings → Official Exam Dates, Home countdown).
 *
 * - Deterministic ids (see revisionPlan.ts) → upserts cleanly, never duplicates,
 *   and matches the rows already inserted in Supabase.
 * - Guarded by a localStorage flag so if the user deliberately deletes an
 *   exam date on this device, it is not resurrected on every boot.
 * - Seeded rows are `pending` → normal sync pushes them to Supabase.
 */
const SEED_FLAG_KEY = 'yours_foundation_exams_jan2027_seeded_v1';

export async function ensureFoundationExamsJan2027(): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(SEED_FLAG_KEY) === '1') return;

    const existing = await db.table('exams').toArray();
    const ids = new Set(existing.map((e: any) => e.id));
    const nameDates = new Set(existing.map((e: any) => `${e.name}|${e.date}`));

    for (const exam of FOUNDATION_EXAMS_JAN_2027) {
      if (ids.has(exam.id) || nameDates.has(`${exam.name}|${exam.date}`)) continue;
      await addRecord('exams', {
        id: exam.id,
        level: 'Foundation',
        name: exam.name,
        date: exam.date,
        marks_obtained: 0,
        marks_total: exam.marks_total,
        created_at: new Date().toISOString(),
      });
    }

    if (typeof localStorage !== 'undefined') localStorage.setItem(SEED_FLAG_KEY, '1');
  } catch (err) {
    console.error('[examSeed] failed:', err);
  }
}
