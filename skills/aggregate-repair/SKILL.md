# Row101 — SQL aggregate repair and complete classification

Search cues: aggregate repair SQL null COUNT query full result. Before a global claim, replace the preview with one complete aggregate over exactly the same authorized population, not over the LIMIT subquery. For a relation named scoped_shipments with one row per parcel and nullable delay_minutes:

    SELECT COUNT(*) AS total,
           COUNT(*) FILTER (WHERE delay_minutes > 0) AS late,
           COUNT(*) FILTER (WHERE delay_minutes IS NULL) AS unknown
    FROM scoped_shipments;

These counts in SQLite return one row even for an empty input. COUNT(delay_minutes) would silently skip missing observations. With 120 parcels, 0 positive delays and 3 unknown values, say "0 confirmed late; 3 unclassified; the true count may be 0 to 3." A positive late count answers existence even if some values are unresolved. A zero count with zero unknowns settles absence only for this complete scope.

If forced to page, use stable ordering with a unique tie-breaker within a snapshot. Check continuation and unique entity IDs. Stop on inconsistent totals, changing snapshots, repeated cursors or an untrusted end marker. Preserve the preview and the aggregate as separate evidence.

Answer template: scope and snapshot; witnessed count; exact total or unknown; tight range; supported conclusion; smallest next query. A Knolo receipt verifies the record and image pin. It does not certify a database, guarantee coverage or establish the conclusion.
