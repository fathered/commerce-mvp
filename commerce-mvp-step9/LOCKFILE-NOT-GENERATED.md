# Lockfile status

`pnpm-lock.yaml` is intentionally not fabricated in this generated foundation because
the artifact environment could not reliably reach the npm registry.

First networked local run:

```bash
corepack enable
pnpm install
```

Then commit the generated `pnpm-lock.yaml` and change CI install commands from
`--no-frozen-lockfile` to `--frozen-lockfile`.

Until that is done, dependency versions are still explicitly pinned in `package.json`,
but transitive dependencies are not reproducibly locked.
