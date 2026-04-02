import { NextResponse } from "next/server";

import {
  backendUnavailableResponse,
  backendUrl,
  BackendUnavailableError,
  fetchBackend,
  getTokenFromCookie,
} from "@/lib/server-api";


export async function POST() {
  const token = await getTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Not authenticated." }, { status: 401 });
  }

  let response: Response;
  try {
    response = await fetchBackend(backendUrl("/api/v1/auth/ws-token"), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    if (error instanceof BackendUnavailableError) {
      return backendUnavailableResponse(error.message);
    }
    return backendUnavailableResponse();
  }

  const payload = await response.text();
  return new NextResponse(payload, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
    },
  });
}
