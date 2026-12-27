# Row101 — truncated preview, negative claims and the last unseen shipment

Search cues: row101 preview limit missing row empty result truncation. Apply before reporting "none", "all", or "no exceptions" from a capped list, CSV sample, search page, or database tool.

Two worlds: 120 parcels, IDs 1..120. A has no delays. B has just one, 49 minutes, on parcel 101. SELECT id, delay_minutes FROM shipment ORDER BY id LIMIT 100 yields identical previews. Even an authenticated receipt of those rows cannot distinguish A from B.

A visible, in-scope late parcel supports "at least one was late". No visible delay supports "none among the 100 observed". It does not settle whether the entire batch was on time. Request an exact aggregate under the same filters and snapshot. If unavailable, give the visible denominator, scope, and unresolved remainder rather than a universal statement.

Probe a cap of k by reading k+1 only when you control the complete query and know there is no lower upstream limit. Return the first k and hasMore. The extra observation detects truncation, not how many unseen parcels were late. Exactly k rows from a tool of unknown completeness prove neither exhaustion nor truncation. A short page or an empty page with a continuation is not an exhaustion signal.

Try: node demo.mjs 100. Among 120 positions for a single late shipment the naïve rule misses 20. Abstention on those 20 is not detection. A same-scope COUNT recovers all 120 answers.
