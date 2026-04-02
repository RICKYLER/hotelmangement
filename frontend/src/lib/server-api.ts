import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";


export const BACKEND_UNAVAILABLE_MESSAGE =
  "Backend API is unavailable. Start the FastAPI server on http://127.0.0.1:8000 and try again.";


export class BackendUnavailableError extends Error {
  constructor(message = BACKEND_UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = "BackendUnavailableError";
  }
}


export function backendUrl(path: string) {
  const baseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";
  return `${baseUrl}${path}`;
}


export async function getTokenFromCookie() {
  const cookieStore = await cookies();
  return cookieStore.get("hotel_access_token")?.value;
}


export async function fetchBackend(input: string, init?: RequestInit) {
  try {
    return await fetch(input, {
      ...init,
      cache: "no-store",
    });
  } catch (error) {
    throw new BackendUnavailableError(
      error instanceof Error && error.message ? `${BACKEND_UNAVAILABLE_MESSAGE}` : BACKEND_UNAVAILABLE_MESSAGE,
    );
  }
}


export function backendUnavailableResponse(message = BACKEND_UNAVAILABLE_MESSAGE) {
  return NextResponse.json({ detail: message }, { status: 503 });
}


export async function proxyBackendRequest(request: NextRequest, path: string) {
  const token = await getTokenFromCookie();
  const targetUrl = `${backendUrl(`/api/v1/${path}`)}${request.nextUrl.search}`;
  const body =
    request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();

  let response: Response;
  try {
    response = await fetchBackend(targetUrl, {
      method: request.method,
      headers: {
        ...(request.headers.get("content-type")
          ? { "Content-Type": request.headers.get("content-type") as string }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? new Uint8Array(body) : undefined,
    });
  } catch (error) {
    if (error instanceof BackendUnavailableError) {
      return backendUnavailableResponse(error.message);
    }
    return backendUnavailableResponse();
  }

  const responseBody = await response.arrayBuffer();
  const headers = new Headers();
  const contentType = response.headers.get("content-type");
  const contentDisposition = response.headers.get("content-disposition");
  if (contentType) headers.set("Content-Type", contentType);
  if (contentDisposition) headers.set("Content-Disposition", contentDisposition);
  return new NextResponse(responseBody, {
    status: response.status,
    headers,
  });
}
