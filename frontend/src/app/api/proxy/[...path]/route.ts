import { NextRequest } from "next/server";

import { proxyBackendRequest } from "@/lib/server-api";


export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyBackendRequest(request, path.join("/"));
}


export async function POST(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyBackendRequest(request, path.join("/"));
}


export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyBackendRequest(request, path.join("/"));
}


export async function PUT(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyBackendRequest(request, path.join("/"));
}


export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyBackendRequest(request, path.join("/"));
}
