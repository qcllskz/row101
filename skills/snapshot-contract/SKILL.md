# Row101 — snapshot drift, page cursors and scope

Search cues: snapshot drift cursor pagination scope duplicate group join. A preview and a total are compatible only if they refer to the same population at the same logical instant. Use an adapter-controlled scope identifier for tenant, filter, access boundary, date interval with time zone, entity grain, and predicate version. Pair it with a real snapshot or immutable dataset version. A string match alone cannot verify that the provider honored it.

Page 1 of a mutable feed returns A,B. A is then removed, leaving B,C. OFFSET 2 now yields nothing. The visited set A,B was never a complete observation of the initial feed A,B,C. Seek cursors avoid one offset problem but cannot by themselves freeze changing predicates. Use a consistent read or a versioned export. After drift, restart under a single snapshot or limit the answer to individually witnessed facts and their times.

Check grain before comparing counts. A join returning three order lines for order A and one for B describes two orders, not four. Decide whether any line or every line makes an order late, resolve nulls, then aggregate to one row per order. A DISTINCT on a joined numeric amount loses legitimate repeated amounts. Reject duplicates at the boundary rather than silently discarding disputes.

If the tool hides rows outside the current caller's access, never enlarge that scope. Report "within the accessible export" and use only permitted aggregates.
