"""Run the private buoy worker for the lifetime of its parent ChadSurf API."""
import sys
import threading

import uvicorn


def main():
    server = uvicorn.Server(uvicorn.Config("iot.main:app", host="127.0.0.1",
                                           port=int(sys.argv[1]), timeout_graceful_shutdown=3))

    def watch_parent():
        sys.stdin.buffer.read()
        server.should_exit = True

    threading.Thread(target=watch_parent, daemon=True).start()
    server.run()


if __name__ == "__main__":
    main()
