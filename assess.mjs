/**
 * An adapter MUST certify one row per distinct entity under the same
 * scope and snapshot as the question. Treat null as unresolved, not false.
 * An absent upper bound is represented as null, never JSON Infinity.
 */
function requireThat(condition, reason) {
  if (!condition) throw new TypeError(reason);
}
const identifier = id => typeof id === 'string' && id.trim().length > 0;
const count = n => Number.isSafeInteger(n) && n >= 0;

export function assess(question, page) {
  const { scope, snapshot, atLeast = 1 } = question;
  const { rows, total = null, hasMore = null } = page;
  requireThat(identifier(scope) && identifier(snapshot), 'unbound question');
  requireThat(scope === page.scope && snapshot === page.snapshot, 'scope or snapshot mismatch');
  requireThat(count(atLeast), 'invalid threshold');
  requireThat(Array.isArray(rows), 'expected rows');
  requireThat(total === null || count(total), 'invalid total');
  requireThat(hasMore === null || typeof hasMore === 'boolean', 'invalid continuation');

  const seen = new Set();
  let matches = 0, unresolved = 0, witness = null;
  for (const row of rows) {
    requireThat(identifier(row?.id) && !seen.has(row.id), 'missing or duplicate entity');
    seen.add(row.id);
    if (row.match === true) { matches++; witness ??= row.id; }
    else if (row.match === null) unresolved++;
    else requireThat(row.match === false, 'expected true, false, or null');
  }
  const shown = seen.size;
  if (total !== null) {
    requireThat(total >= shown, 'total smaller than preview');
    requireThat(hasMore === null || hasMore === (total > shown), 'inconsistent continuation');
  }
  const size = total ?? (hasMore === false ? shown : null);
  const possible = size === null ? null : size - (shown - matches - unresolved);
  const verdict = matches >= atLeast ? 'yes'
    : possible !== null && possible < atLeast ? 'no' : 'unknown';
  const next = verdict !== 'unknown' ? 'done'
    : size === shown ? 'resolve missing classifications'
    : 'aggregate over the same snapshot, including unknowns';
  return {
    verdict, lower: matches, upper: possible, witness, shown, unresolved,
    coverage: size === shown ? 'complete' : hasMore === true || size !== null ? 'partial' : 'unverified',
    next,
  };
}
