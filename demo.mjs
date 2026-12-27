import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { assess } from './assess.mjs';

const target = { scope: 'one row per shipment; delay_minutes > 0', snapshot: 'fixture-v1' };

export function run(cap = 100) {
  assert(Number.isInteger(cap) && cap >= 1 && cap <= 120, 'cap must be 1..120');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE shipment (id INTEGER PRIMARY KEY, delay_minutes INTEGER NOT NULL)');
    const add = db.prepare('INSERT INTO shipment VALUES(?, 0)');
    for (let id = 1; id <= 120; id++) add.run(id);
    const preview = db.prepare('SELECT id, delay_minutes FROM shipment ORDER BY id LIMIT ?');
    const summary = db.prepare('SELECT COUNT(*) AS n, COUNT(*) FILTER (WHERE delay_minutes > 0) AS late FROM shipment');
    const move = db.prepare('UPDATE shipment SET delay_minutes = CASE WHEN id = ? THEN 49 ELSE 0 END');
    const asRows = data => data.map(r => ({ id: String(r.id), match: r.delay_minutes > 0 }));
    const baseline = preview.all(cap);
    const baselineTruth = summary.get();
    const result = { cap, positions: 120, naiveMisses: 0, correctlyDeferred: 0,
      contradictions: 0, aggregateMisses: 0, indistinguishableFromNoLate: 0 };
    for (let id = 1; id <= 120; id++) {
      move.run(id);
      const raw = preview.all(cap + 1);
      const rows = asRows(raw.slice(0, cap));
      const full = summary.get();
      const evidence = assess(target, { ...target, rows, hasMore: raw.length > cap });
      const truth = full.late > 0 ? 'yes' : 'no';
      if (!rows.some(r => r.match)) result.naiveMisses++;
      if (evidence.verdict === 'unknown') result.correctlyDeferred++;
      if (evidence.verdict !== 'unknown' && evidence.verdict !== truth) result.contradictions++;
      if (full.n !== 120 || full.late !== 1) result.aggregateMisses++;
      if (JSON.stringify(baseline) === JSON.stringify(raw.slice(0, cap))) {
        assert.equal(baselineTruth.late, 0);
        assert.equal(full.late, 1);
        result.indistinguishableFromNoLate++;
      }
    }
    return result;
  } finally { db.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(run(Number(process.argv[2] ?? 100)), null, 2));
}
