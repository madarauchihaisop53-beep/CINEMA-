/**
 * Client-side fetch helper for the /api/tmdb proxy.
 */

export class ApiError extends Error {
  status: number;
  kind: "rate_limited" | "tmdb_error" | "network" | "unsupported" | "internal";
  constructor(
    message: string,
    status: number,
    kind: ApiError["kind"] = "tmdb_error",
  ) {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

export async function apiGet<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const url = new URL(`/api/tmdb/${path}`, window.location.origin);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  let res: Response;
  try {
    res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  } catch {
    throw new ApiError("Network error — check your connection.", 0, "network");
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let kind: ApiError["kind"] = "tmdb_error";
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      if (body?.error === "rate_limited") {
        kind = "rate_limited";
        message = "Too many requests to the metadata service. Please wait a moment.";
      } else if (body?.error === "unsupported_tmdb_path") {
        kind = "unsupported";
      }
      if (body?.message) message = body.message;
    } catch {
      /* ignore */
    }
    throw new ApiError(message, res.status, kind);
  }
  return (await res.json()) as T;
}
