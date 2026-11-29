# Architecture rules

- Store user-provided guide images as Lovable Assets pointers and import their URLs, so uploaded media stays out of the source repository.
- Keep tier-list data access in a JavaScript extapi service and ranking transformations in pure JavaScript helpers, so the existing backend can evolve independently of the board UI.
- Share Eurovision nominations through one year-keyed query and extapi service; keep snake-draft rules in tested JavaScript helpers and draft state in memory until a shared API is available.