import { toast } from "sonner";
import { ApiError } from "./errors";

// The only thing that changes when the real backend is ready:
// set VITE_API_BASE_URL in .env (e.g. http://localhost:5000/api).
const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "");
export const isMockApi = !BASE_URL;

/** Origin of the backend (no /api), used by the Socket.io client. */
export const API_ORIGIN = BASE_URL ? new URL(BASE_URL).origin : null;

// Filled in by <ApiAuthBridge /> once Clerk has loaded.
const session = { getToken: null, user: null };

export function setApiSession({ getToken, user }) {
  session.getToken = getToken;
  session.user = user;
}

export function getSessionToken() {
  return session.getToken?.() ?? null;
}

// --- Cold starts --------------------------------------------------------------
// Free hosting (e.g. Render's free plan) puts the API to sleep after ~15 idle minutes,
// and the first request then takes up to a minute while it wakes. Two things soften that:
//  1. warmUpApi() pings /health the moment the site opens, so the server is already
//     waking while the visitor reads the landing page or signs in.
//  2. If any request is still waiting after a few seconds, one toast explains why,
//     instead of the app looking frozen (which makes people click again).
let warmedUp = false;
export function warmUpApi() {
  if (isMockApi || warmedUp) return;
  warmedUp = true;
  // no-cors: we don't need to read the answer, only to make the server start.
  fetch(`${BASE_URL}/health`, { mode: "no-cors", cache: "no-store" }).catch(() => {});
}

const SLOW_REQUEST_MS = 5000;
let slowToastId = null;
let pendingSlow = 0;

function watchSlowRequest() {
  let counted = false;
  const timer = setTimeout(() => {
    counted = true;
    pendingSlow += 1;
    slowToastId ??= toast.loading("Waking up the server…", {
      description: "This can take up to a minute after a quiet spell. Hang tight, no need to click again.",
    });
  }, SLOW_REQUEST_MS);

  return () => {
    clearTimeout(timer);
    if (!counted) return;
    pendingSlow -= 1;
    if (pendingSlow === 0 && slowToastId != null) {
      toast.dismiss(slowToastId);
      slowToastId = null;
    }
  };
}

function cleanQuery(query = {}) {
  return Object.fromEntries(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
}

/**
 * Returns the full envelope: { data, meta }.
 * `body` may be a plain object (sent as JSON) or FormData (file uploads).
 */
async function requestRaw(method, path, { query, body } = {}) {
  const params = cleanQuery(query);

  if (isMockApi) {
    // Loaded on demand, so the mock data never ships to users of the real API.
    const { mockRequest } = await import("./mock/adapter");
    const data = await mockRequest({ method, path, query: params, body, me: session.user });
    // Mock list routes return { items, meta } — split them the same way as the real API.
    if (data && typeof data === "object" && "meta" in data && Array.isArray(data.items)) {
      const { meta, ...rest } = data;
      return { data: rest, meta };
    }
    return { data, meta: undefined };
  }

  const token = await session.getToken?.();
  const qs = new URLSearchParams(params).toString();
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const doneWatching = watchSlowRequest();
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}${qs ? `?${qs}` : ""}`, {
      method,
      headers: {
        // For FormData the browser sets multipart/form-data with the boundary itself.
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } finally {
    doneWatching();
  }

  if (res.status === 204) return { data: null, meta: undefined };
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.message || res.statusText, json?.errors);
  // Backend responses look like { success, data, message, meta? }.
  if (json && typeof json === "object" && "success" in json) return { data: json.data, meta: json.meta };
  return { data: json, meta: undefined };
}

async function request(method, path, options) {
  return (await requestRaw(method, path, options)).data;
}

/**
 * For paginated endpoints. Always resolves to { items, meta, ...extra } whether the
 * backend sent an array (`data: [...]`) or an object (`data: { items, unreadCount }`).
 */
async function requestList(path, query) {
  const { data, meta } = await requestRaw("GET", path, { query });
  if (Array.isArray(data)) return { items: data, meta: meta ?? {} };
  return { ...data, items: data?.items ?? [], meta: meta ?? data?.meta ?? {} };
}

export const api = {
  get: (path, query) => request("GET", path, { query }),
  list: (path, query) => requestList(path, query),
  post: (path, body) => request("POST", path, { body }),
  put: (path, body) => request("PUT", path, { body }),
  patch: (path, body) => request("PATCH", path, { body }),
  delete: (path, body) => request("DELETE", path, { body }),
};
