# Deployment version

`GET /version` is public and returns HTTP 200 with exactly three string fields:
`commit`, `version`, and `tag`. No credentials or other environment settings are exposed.
Caddy also forwards `/api/version` to this endpoint.

Metadata is read at startup: `APP_COMMIT_SHA` defaults to `dev`, `APP_VERSION`
defaults to `backend/package.json`'s version, and `APP_TAG` defaults to an empty
string. Blank values use the same defaults; surrounding whitespace is trimmed.

The frontend footer displays the first seven characters of the build-time
`VITE_APP_COMMIT_SHA`, or `dev` when unavailable. Set the same `APP_COMMIT_SHA`
for the backend and frontend Docker builds to identify the deployed revision.
