import { createApi } from "./api.ts";
import { openDatabase, seedCatalog } from "./db.ts";
import { startBuoyWorker } from "./buoy-worker.ts";

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid PORT");
if (
  process.env.NODE_ENV === "production" &&
  !process.env.APP_ORIGIN?.startsWith("https://")
)
  throw new Error("Production APP_ORIGIN must use HTTPS");
const db = await openDatabase();
if (
  process.env.SEED_DEMO_SPOTS === "1" &&
  process.env.NODE_ENV !== "production"
)
  await seedCatalog(db);
const server = createApi(db, process.env.APP_ORIGIN ?? "http://localhost:5173");
let stopWorker: (() => void) | undefined;
server.listen(port, "127.0.0.1", () => {
  stopWorker = startBuoyWorker();
  console.log(`SurfTrack API listening on http://127.0.0.1:${port}`);
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    stopWorker?.();
    server.close(() => void db.end());
  });
