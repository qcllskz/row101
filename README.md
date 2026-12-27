# Row 101 · When is “none” a defensible answer?

An agent sees 100 on-time shipments. Can it tell whether any shipment is late? These two order books have the same 100-row preview and the same size:

| Book | Visible 1–100 | Hidden 101 | Hidden 102–120 | Correct answer |
|---|---|---|---|---|
| A | on time | on time | on time | No |
| B | on time | 49 min late | on time | Yes |

This repository pairs a four-card [Knolo](https://github.com/HiveForensics-AI/knolo-core) knowledge image with an executable check. The cards help an agent ask for the minimum missing evidence. The checker can answer a threshold query even on a partial page, when both extremes force the same decision.

## Run without a model or credentials

Use Node 24 (tested on Windows, v24.22.3). No dependencies are required for these two commands:

```sh
node demo.mjs 100
node --test test.mjs
```

The demo moves one late shipment through 120 positions in SQLite. At a cap of 100, treating a preview as complete misses 20 delays. The guard correctly defers 20 times with zero contradictory answers. **It did not find the missing rows.** A complete aggregate found the right answer in all 120 cases. Try caps 1 and 120. The test oracle checks 12,284 bounded decisions by enumerating compatible binary worlds, plus unbounded pages, invalid metadata and six SQLite cap settings. These are synthetic contract tests, not a model benchmark.

## Use the checker at a tool boundary

```js
import { assess } from './assess.mjs';

const scope = 'one row per accessible invoice; overdue at cutoff';
const snapshot = 'export-v3';
const rows = [true, false, false, null, true, false].map((match, i) => ({ id: String(i), match }));
for (const atLeast of [2, 4, 6]) {
  const check = assess({ scope, snapshot, atLeast }, { scope, snapshot, rows, total: 8 });
  console.log(check.verdict, check.lower, check.upper);
}
// yes 2 5    unknown 2 5    no 2 5
```

Pass one row per distinct entity. A trusted adapter, not a model, must bind the authorized population, predicate and snapshot. True means witnessed, false means ruled out, null means unresolved. Only pass an exact same-scope total. Only set `hasMore: false` for a **cumulative** list certified exhaustive, never for an isolated last page. Omit both fields when coverage is unknown. Null upper bound means unbounded. Invalid identities or inconsistent evidence throw: abstain and reacquire rather than treating the error as a negative answer. A matching pair of strings cannot attest to a provider's behavior.

## Verify the portable evidence

Use pnpm 11.24.0 with the included lock. Only dependency installation needs the registry. No upload, registry login, network service or real skills directory is required for the remaining steps.

```sh
pnpm install --ignore-scripts --frozen-lockfile
node proof.mjs check
node proof.mjs replay
```

- **check** verifies the distributed V5 and the [query](proof/query.json), reruns receipt verify and cite, and compares the [verification](proof/verify.txt) and [citation](proof/cite.json). The original query was `preview limit`.
- **replay** mounts a copy under a fresh receiver home, starts the pinned MCP server over stdio, checks all four first hits and audit records, then exports, verifies and cites a new receipt. Its ID and bundle bytes may differ.
- **issue** (maintainers, fresh copy without the proof directory) builds only the four named [cards](skills/) via knolo-box and then runs that pipeline. It refuses to overwrite existing evidence. Verify the *distributed* bytes against the pin; a rebuild may have different metadata.

| Query | Expected first card |
|---|---|
| preview limit | [Negative claims](skills/preview-limit/SKILL.md) |
| threshold bounds | [Unknown classifications](skills/threshold-bounds/SKILL.md) |
| snapshot drift | [Pagination and grain](skills/snapshot-contract/SKILL.md) |
| aggregate repair | [SQLite repair](skills/aggregate-repair/SKILL.md) |

Direct CLI equivalents after install:

```sh
pnpm exec knolo receipt verify proof/query.json --pack proof/skills.v5
pnpm exec knolo receipt cite proof/query.json --pack proof/skills.v5
```

[Image](proof/skills.v5) · [Policy](proof/policy.json) · [Pin](proof/pin.json)

```text
sha256     2965260eeb93642e8bfdc574a80c5d9a93066ecea8654353ec5c84987b1b09f2
stateRoot  sha256-b40e0c40874d6f4f53e6b216693f8fa507feb61288b65d7420d2337103ba9c9c
bundle     sha256-dbb437f761bae4a01c2e1cbf2b2a262ee2037c7936c7ba5902e28bc841c2ef02
```

A verified receipt establishes record integrity and replay against the pinned image, not the truth of a business claim or the completeness of an external database. Compare the pin against an independently supplied value before relying on it.

License: [Apache-2.0](LICENSE). Original example, documentation and tests developed using OpenAI Codex. No customer records or private transcripts are included.
