import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ApiError } from "./validation.ts";
import { buoyOrigin } from "./buoy-worker.ts";

const readableRoutes = /^\/(?:alerts|spots\/[a-z0-9-]+\/conditions|buoys(?:\/thresholds|\/[a-z0-9-]+\/(?:readings|stream))?)$/;
const simulationRoutes = /^\/buoys\/[a-z0-9-]+\/(?:simulate-overshoot|inject-fault)$/;

export async function forwardBuoyRequest(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  send: (data: unknown, status?: number) => void,
) {
  const path = url.pathname.slice("/api/iot".length);
  const allowed =
    (req.method === "GET" && readableRoutes.test(path)) ||
    (req.method === "POST" && simulationRoutes.test(path));
  if (!allowed) throw new ApiError(404, "Endpoint not found");

  const upstream = new URL(
    `/api${path}${url.search}`,
    buoyOrigin,
  );
  const controller = new AbortController();
  const disconnect = () => controller.abort();
  res.once("close", disconnect);
  const timeout = setTimeout(disconnect, path.endsWith("/conditions") ? 30_000 : 10_000);
  try {
    const response = await fetch(upstream, {
      method: req.method,
      redirect: "error",
      signal: controller.signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new ApiError(response.status, "The buoy service could not complete the request.");
    }
    if (!path.endsWith("/stream")) return send(await response.json());

    if (
      !response.body ||
      !response.headers.get("content-type")?.startsWith("text/event-stream")
    )
      throw new ApiError(502, "The buoy service did not return a live stream.");
    clearTimeout(timeout);
    res.writeHead(200, { "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    await pipeline(Readable.fromWeb(response.body), res);
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) {
      res.destroy();
      return;
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, "The buoy service is unavailable. Please try again.");
  } finally {
    clearTimeout(timeout);
    res.off("close", disconnect);
  }
}
