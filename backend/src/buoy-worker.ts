import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const localPython = fileURLToPath(new URL(
  process.platform === "win32" ? "../.venv/Scripts/python.exe" : "../.venv/bin/python",
  import.meta.url,
));
const port = Number(process.env.BUOY_PORT || 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid BUOY_PORT");
export const buoyOrigin = `http://127.0.0.1:${port}`;

export function startBuoyWorker() {
  const python = process.env.BUOY_PYTHON || (existsSync(localPython) ? localPython : "python");
  let child: ChildProcess;
  let retry: NodeJS.Timeout;
  let stopped = false;

  function launch() {
    child = spawn(python, ["-m", "iot", String(port)], {
      cwd: root,
      stdio: ["pipe", "inherit", "inherit"],
      windowsHide: true,
    });
    child.on("error", (error) => console.error("Cannot launch buoy worker:", error.message));
    child.once("close", () => {
      if (!stopped) retry = setTimeout(launch, 10000);
    });
  }
  launch();
  return () => {
    stopped = true;
    clearTimeout(retry);
    child.stdin?.end();
  };
}
