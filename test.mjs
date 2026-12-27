import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess } from './assess.mjs';
import { run } from './demo.mjs';

const q = { scope: 'invoices with unpaid balance', snapshot: 'D1' };
const sample = (...values) => values.map((match, i) => ({ id: String(i + 1), match }));
const ask = (matches, info = {}, n = 1) => assess({ ...q, atLeast: n }, { ...q, rows: sample(...matches), ...info });

test('same visible page can support a witness, a bound, or abstention', () => {
  assert.equal(ask([true], { hasMore: true }).witness, '1');
  assert.equal(ask([false]).verdict, 'unknown');
  assert.equal(ask([false], { hasMore: false }).verdict, 'no');
  assert.equal(ask([false, false], { total: 3 }, 2).verdict, 'no');
  assert.equal(ask([null], { total: 1 }).verdict, 'unknown');
  assert.equal(ask([], { total: 0 }).verdict, 'no');
  assert.equal(ask([], { hasMore: true }).verdict, 'unknown');
  assert.equal(ask([false], { total: Number.MAX_SAFE_INTEGER }).upper, Number.MAX_SAFE_INTEGER - 1);
  assert.equal(ask([true, null], { total: Number.MAX_SAFE_INTEGER }).upper, Number.MAX_SAFE_INTEGER);
});

test('reject drift, duplicate identities, bad values and inconsistent metadata', () => {
  const page = { ...q, rows: sample(false) };
  for (const change of [{ snapshot: 'D2' }, { scope: '' }, { total: 0 }, { total: 1.5 },
    { total: 1, hasMore: true }, { total: 2, hasMore: false }, { hasMore: 'false' },
    { rows: [...page.rows, ...page.rows] }, { rows: [null] }, { rows: sample(0) },
    { rows: sample('no') }, { rows: sample(undefined) }, { total: NaN }, { total: Infinity }]) {
    assert.throws(() => assess(q, { ...page, ...change }), TypeError);
  }
  assert.throws(() => ask([], {}, -1));
});

// Oracle: enumerate possible complete worlds, not a second bounds formula.
function* words(symbols, n) {
  if (!n) { yield []; return; }
  for (const tail of words(symbols, n - 1)) for (const value of symbols) yield [value, ...tail];
}

test('compare every ternary observation against every matching binary world up to six entities', t => {
  let cases = 0;
  for (let total = 0; total <= 6; total++) {
    const worlds = [...words([true, false], total)];
    for (let shown = 0; shown <= total; shown++) {
      for (const page of words([true, false, null], shown)) {
        const counts = worlds.filter(w => page.every((v,i) => v === null || w[i] === v))
          .map(w => w.filter(Boolean).length);
        for (let n = 0; n <= total + 1; n++) {
          const got = ask(page, { total }, n);
          const expected = counts.every(x => x >= n) ? 'yes' : counts.every(x => x < n) ? 'no' : 'unknown';
          assert.equal(got.verdict, expected);
          assert.equal(got.lower, Math.min(...counts));
          assert.equal(got.upper, Math.max(...counts));
          cases++;
        }
      }
    }
  }
  t.diagnostic(cases + ' bounded decisions checked');
});

test('no total: an unseen suffix may have any number of matches', () => {
  for (let size = 0; size <= 4; size++) for (const row of words([true,false,null], size)) {
    for (const hasMore of [true, null]) for (let n = 0; n < 7; n++) {
      const got = ask(row, { hasMore }, n);
      assert.equal(got.upper, null);
      assert.equal(got.verdict, row.filter(x => x === true).length >= n ? 'yes' : 'unknown');
    }
  }
});

test('SQLite differential replay with full, boundary and short pages', () => {
  for (const cap of [1, 99, 100, 101, 119, 120]) {
    const missed = 120 - cap;
    assert.deepEqual(run(cap), { cap, positions: 120, naiveMisses: missed,
      correctlyDeferred: missed, contradictions: 0, aggregateMisses: 0,
      indistinguishableFromNoLate: missed });
  }
});
