/**
 * One place for talking to the backend.
 * Every page used to copy its own fetch + error handling; this replaces all of that.
 */

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export class ApiError extends Error {
  constructor(message, status, { network = false, data = null, retryAfter = null } = {}) {
    super(message);
    this.status = status;
    this.network = network;
    this.data = data; // the full error body, for endpoints that send more than `detail`
    this.retryAfter = retryAfter; // seconds, from a 429's Retry-After header
  }
}

/** Turn FastAPI's error shapes (string, or a list of validation errors) into one readable sentence. */
function readableDetail(detail, fallback) {
  if (!detail) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0];
    const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : null;
    const msg = (first.msg || "").replace(/^Value error, /, "");
    if (field === "code") return "Enter the 6-digit code from the email.";
    if (field === "email") return "Enter a valid email address.";
    return field ? `${String(field).replace(/_/g, " ")}: ${msg}` : msg || fallback;
  }
  return fallback;
}

/**
 * api("/api/cv/", { token })                         GET
 * api("/api/cv/", { method: "POST", body: {...}, token })   JSON body
 * api("/api/analysis/upload", { method: "POST", form: formData, token })
 * api("/api/cv/1/pdf", { token, as: "blob" })
 */
export async function api(path, { method = "GET", body, form, token, as = "json", timeout = 20000, signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  signal?.addEventListener("abort", () => controller.abort());

  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      throw new ApiError("The server took too long to respond. Try again in a moment.", 0, { network: true });
    }
    throw new ApiError("Can't reach CVision right now. Check your connection and try again.", 0, { network: true });
  }
  clearTimeout(timer);

  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    const fallback =
      res.status >= 500 ? "Something went wrong on our side. Try again in a moment." : `Request failed (${res.status}).`;
    const retryAfter = Number(res.headers.get("Retry-After")) || null;
    throw new ApiError(readableDetail(data?.detail, fallback), res.status, { data, retryAfter });
  }

  if (res.status === 204) return null;
  if (as === "blob") return res.blob();
  return res.json();
}
