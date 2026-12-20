# Hub read-only mode

A trial (turtleos ADR 0034): a `Decision` table and detail view over the local
machine hub. Separate from the main app; it has no embedded kernel and no write
routes. Listens on `127.0.0.1` only. There is no login, so any local process or
user can read what it serves.

From the repo root (needs `just`, `mise` with Node 24, and installed
dependencies):

```bash
just hub                    # build, then serve http://127.0.0.1:1415
just hub-build              # build only
```

`HUB_UI_PORT` changes the port. Ctrl+C stops the server. Tests, from
`apps/web`:

```bash
pnpm exec vitest run --config hub/vitest.config.ts
```

Use `start.mjs`, not `.output/server/index.mjs`: the latter listens on all
interfaces (the request guard still refuses non-loopback clients).

The hub is found the same way turtle-graphd finds it (`TRELLIS_HUB_URL` +
`TRELLIS_HUB_API_KEY`, else the local hub config file). Non-loopback hub URLs are
refused.
