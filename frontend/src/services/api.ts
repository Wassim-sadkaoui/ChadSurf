export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request(path: string, method = "GET", payload?: unknown) {
  const response = await fetch(`/api/${path}`, {
    method,
    credentials: "same-origin",
    ...(payload === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (response.status === 401 && path !== "auth/me" && path !== "auth/login")
      window.dispatchEvent(new Event("surftrack:expired"));
    throw new ApiError(response.status, error?.error?.message ?? "ChadSurf API is unavailable.");
  }
  return response;
}

export async function api<T>(path: string, method = "GET", payload?: unknown): Promise<T> {
  const response = await request(path, method, payload);
  return (await response.json()).data;
}
