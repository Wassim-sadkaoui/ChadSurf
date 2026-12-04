# ChadSurf frontend

The original Lovable interface runs on TanStack Start, React, and TypeScript. The shared provider loads the signed-in account, session activity, favorites, and surf spot catalog from the sibling backend; research endpoints require an administrator account.

See the [ChadSurf setup guide](../README.md) for starting the backend, creating an administrator, and testing the workflow.

## Development

Use Node.js 26 or newer and Bun:

```sh
bun install --frozen-lockfile
bun run dev
bun run test
bun run lint
bunx --no-install tsc --noEmit
bun run build
```

The Nitro development server uses port 5173 and proxies `/api` to port 3001. The artwork, example forecasts, and illustrative coastal maps are not live data.
