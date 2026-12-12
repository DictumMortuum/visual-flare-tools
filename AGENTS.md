# Architecture rules

- Store user-provided guide images as Lovable Assets pointers and import their URLs, so uploaded media stays out of the source repository.
- Keep tier-list data access in a JavaScript extapi service and ranking transformations in pure JavaScript helpers, so the existing backend can evolve independently of the board UI.
- Share Eurovision nominations through one year-keyed query and extapi service; keep snake-draft rules in tested JavaScript helpers and cache draft state per user/year in the browser so refreshes preserve progress without a shared API.- Store small-tool records (e.g. confessions) in the generic extapi `/rest/entries` table keyed by `tool`, via src/api/entriesService.js, so future tools need no new backend table.
- Admin-only pages check src/lib/admin.js (ADMIN_EMAILS) client-side, since the app has no server-side roles.
