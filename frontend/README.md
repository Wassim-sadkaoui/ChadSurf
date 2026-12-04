# ChadSurf frontend

The original Lovable interface runs on TanStack Start, React, and TypeScript. The shared provider loads the signed-in account, session activity, favorites, and surf spot catalog from the sibling backend; research endpoints require an administrator account.

See the [ChadSurf setup guide](../README.md) for starting the backend, creating an administrator, and testing the workflow.

## Development

Use Node.js 26 or newer. From this directory:

```sh
npm ci
npm run dev
```

Open http://localhost:5173. Nitro proxies `/api` to port 3001, so start the backend separately. You can skip `npm ci` if dependencies are already installed and unchanged. On Windows PowerShell, use `npm.cmd` if running `npm` is blocked.

For frontend checks, run `npm test`, `npm run lint`, `npm exec -- tsc --noEmit`, and `npm run build`. The artwork, example forecasts, and illustrative coastal maps are not live data.
