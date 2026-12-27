# Row101 — threshold bounds with missing classifications

Search cues: threshold bounds cardinality unknown null at least witness. Question: "Do at least k distinct entities satisfy predicate P?" Bind the population, predicate, snapshot and identity before counting. Reject duplicate IDs, contradictions and a total from a different filter. A total estimate or page size is not an exact population size.

Lower bound L = number of distinct observed true rows. Upper bound U = exact total minus distinct observed false rows. Unresolved and unseen rows might all match. With no trusted total and no guarantee of exhaustion there is no finite upper bound. With guaranteed exhaustion, the number of observed distinct entities is the total.

If L >= k, answer yes. If a finite U < k, answer no. Otherwise abstain; identify the smallest missing fact. Example: 8 invoices overall, 6 visible, of which 2 overdue, 3 current, 1 unclassified. Between 2 and 5 are overdue. At least 2? Yes. At least 6? No, even though the page is partial. Exactly 2? Not established.

For "all satisfy P", ask whether at least one violates P and invert only yes/no, preserving unknown. An empty population has no observed violation; make the zero denominator explicit. Do not treat missing dates or inaccessible rows as false. This is a bound on the stated predicate and scope, not a population estimate.

Executable reference: assess.mjs. In this contract null is an unresolved classification. Count only strict Boolean values. A threshold is a non-negative safe integer.
