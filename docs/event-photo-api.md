# Secure event photo API contract

The frontend is prepared for a year-scoped proxy hosted on the existing extapi server, not a new backend. Configure its base URL with `VITE_EVENT_PHOTOS_PROXY_URL` after it exists. This is a public endpoint URL, never a key. For example, if the server implements `/rest/event-photos/:year`, set the URL to `https://extapi.dictummortuum.com/rest/event-photos`.

## GET /rest/event-photos/:year

Return only public event images from bucket `eurovision`, prefix `gallery/<year>/`. The server calls the existing protected file-list endpoint using its server-side `EXTAPI_FILES_API_KEY`. This public, read-only endpoint must not expose arbitrary buckets, non-public files or private metadata. Return an array:

```json
[{"key":"gallery/2026/random-photo.jpg","bucket":"eurovision","filename":"photo.jpg","content_type":"image/jpeg","size":123456,"url":"https://extapi.dictummortuum.com/rest/files/eurovision/gallery/2026/random-photo.jpg"}]
```

Return absolute HTTPS public image URLs. Filter exact year-prefix matches (including the trailing slash). Return [] when there are no photos.

## POST /rest/event-photos/:year

Accept multipart/form-data with one `file`. Require a verified user session: do not trust an email, user identifier or browser-side login flag. The client uses credentials: include; configure credentialed CORS for the published app origin and approved preview origins, not wildcard CORS. If using cookie authentication, enforce Origin/CSRF protection. Add user/IP rate limits and quota controls.

Server validates a four-digit year >=2025; allows JPEG, PNG, WebP and GIF; checks actual file signature, file size <=50 MiB, valid decoded image dimensions and safe content. Reject empty files and HTML/SVG. Strip GPS and other sensitive EXIF metadata when processing images. Use random object names and server-selected bucket/prefix; never accept bucket/folder overrides from the browser. Enforce a server-controlled allowlist of event years that accept uploads if required by the event owner.

Forward the file to POST /rest/files/eurovision with folder=gallery/<year>, using EXTAPI_FILES_API_KEY from server configuration. Return 201 with the same object fields as the GET list. Use 401/403 for invalid sessions, 413 for oversized files, 415 for unsupported content and 429 for rate limiting. Do not return the storage key, raw upstream errors or internal credentials.

The images are publicly visible. The interface warns uploaders to share only images they have permission to publish. No delete operation or bucket administration is exposed in this page.

## Key handling

Rotate the API key previously pasted in chat, and install the replacement only on extapi as EXTAPI_FILES_API_KEY. Never create a VITE-prefixed key variable: those values are bundled into browser code.
