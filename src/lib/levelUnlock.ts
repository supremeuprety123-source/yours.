import { addRecord, getAll } from './store';
import type { Paper } from './types';

/** Official ICAI CA Intermediate papers. Added only when missing — existing rows are never removed. */
export const INTERMEDIATE_PAPERS: { number: number; name: string; group: 'G1' | 'G2' }[] = [
  { number: 1, name: 'Advanced Accounting', group: 'G1' },
  { number: 2, name: 'Corporate and Other Laws', group: 'G1' },
  { number: 3, name: 'Taxation', group: 'G1' },
  { number: 4, name: 'Cost and Management Accounting', group: 'G2' },
  { number: 5, name: 'Auditing and Ethics', group: 'G2' },
  { number: 6, name: 'Financial Management and Strategic Management', group: 'G2' },
];

export async function ensureIntermediatePapers(): Promise<void> {
  const papers = await getAll<Paper>('papers');
  const existing = papers.filter(p => p.level === 'Intermediate');
  for (const spec of INTERMEDIATE_PAPERS) {
    const found = existing.some(
      p => p.number === spec.number || p.name.trim().toLowerCase() === spec.name.toLowerCase(),
    );
    if (found) continue;
    await addRecord('papers', {
      number: spec.number,
      name: spec.name,
      level: 'Intermediate',
      group: spec.group,
      created_at: new Date().toISOString(),
    });
  }
}
