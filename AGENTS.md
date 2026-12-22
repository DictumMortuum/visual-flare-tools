# Architecture rules

- Store user-provided guide images as Lovable Assets pointers and import their URLs, so uploaded media stays out of the source repository.
- Keep tier-list data access in a JavaScript extapi service and ranking transformations in pure JavaScript helpers, so the existing backend can evolve independently of the board UI.
- Share Eurovision nominations through one year-keyed query and extapi service; keep snake-draft rules in tested JavaScript helpers and store draft state per user/year in the generic `/rest/entries` store (tool `fantasy_draft`, via src/api/fantasyDraftService.js) so the admin presentation can score houses from the same saved picks.
- Store small-tool records (e.g. confessions) in the generic extapi `/rest/entries` table keyed by `tool`, via src/api/entriesService.js, so future tools need no new backend table.
- Admin-only pages check src/lib/admin.js (ADMIN_EMAILS) client-side, since the app has no server-side roles.

- The Eurovision results presentation (/eurovision/present) is admin-only via src/lib/admin.js and is linked only from the Eurovision tool; it polls the backend only when polling is switched on, to keep request load low.
- Archive finalized Eurovision public scores as year-keyed `eurovision_results` entries in extapi, copying display fields and four house totals without voter emails; archive pages never fall back to live scores or overwrite a frozen year, so later voting cannot alter history.

- Access event photos through a year-scoped, session-verified extapi proxy; keep the MinIO API key exclusively on the owner’s server, so public clients cannot obtain bucket-wide credentials.
