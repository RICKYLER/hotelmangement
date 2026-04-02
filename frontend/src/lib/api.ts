import type { ApiErrorPayload } from "@/lib/types";


export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}


async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as T;
}

function buildHeaders(init?: RequestInit) {
  const headers = new Headers(init?.headers ?? {});
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}


export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/proxy/${path.replace(/^\//, "")}`, {
    ...init,
    headers: buildHeaders(init),
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await parseResponse<ApiErrorPayload | string>(response).catch(() => undefined)) as
      | ApiErrorPayload
      | string
      | undefined;
    const message =
      typeof payload === "string"
        ? payload
        : payload?.detail || payload?.message || "Request failed. Please try again.";
    throw new ApiError(message, response.status);
  }

  return parseResponse<T>(response);
}


export async function apiFetchRaw(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`/api/proxy/${path.replace(/^\//, "")}`, {
    ...init,
    headers: buildHeaders(init),
    cache: "no-store",
  });
}


export async function loginRequest(payload: { username: string; password: string }) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorPayload = (await response.json().catch(() => undefined)) as ApiErrorPayload | undefined;
    throw new ApiError(errorPayload?.detail || "Invalid username or password.", response.status);
  }

  return response.json();
}


export async function logoutRequest() {
  await fetch("/api/auth/logout", { method: "POST" });
}
