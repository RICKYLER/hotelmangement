import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import {
  backendUnavailableResponse,
  backendUrl,
  BackendUnavailableError,
  fetchBackend,
} from "@/lib/server-api";


export async function POST(request: NextRequest) {
  const body = await request.json();
  let response: Response;
  try {
    response = await fetchBackend(backendUrl("/api/v1/auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof BackendUnavailableError) {
      return backendUnavailableResponse(error.message);
    }
    return backendUnavailableResponse();
  }

  const payload = await response.text();
  const headers = {
    "Content-Type": response.headers.get("content-type") ?? "application/json",
  };

  if (!response.ok) {
    return new NextResponse(payload, { status: response.status, headers });
  }

  const parsed = JSON.parse(payload) as { access_token: string; expires_in_minutes: number };
  const cookieStore = await cookies();
  cookieStore.set("hotel_access_token", parsed.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: parsed.expires_in_minutes * 60,
    path: "/",
  });

  return NextResponse.json({ success: true });
}
