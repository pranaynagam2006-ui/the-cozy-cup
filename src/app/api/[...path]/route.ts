import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxyApiRequest(
  request: NextRequest,
  context: RouteContext,
): Promise<Response> {
  const configuredOrigin =
    process.env.API_ORIGIN ??
    (process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:4000"
      : undefined);
  if (!configuredOrigin) {
    return NextResponse.json(
      { code: "API_NOT_CONFIGURED", message: "Set API_ORIGIN to enable API requests." },
      { status: 503 },
    );
  }

  let apiOrigin: URL;
  try {
    apiOrigin = new URL(configuredOrigin);
    if (
      !["http:", "https:"].includes(apiOrigin.protocol) ||
      apiOrigin.username ||
      apiOrigin.password
    ) {
      throw new Error("Invalid API origin.");
    }
  } catch {
    return NextResponse.json(
      { code: "API_ORIGIN_INVALID", message: "API_ORIGIN must be an HTTP(S) origin." },
      { status: 500 },
    );
  }

  const { path } = await context.params;
  const upstreamUrl = new URL(
    `/api/${path.map((segment) => encodeURIComponent(segment)).join("/")}`,
    apiOrigin.origin,
  );
  upstreamUrl.search = request.nextUrl.search;

  const headers = new Headers();
  for (const name of [
    "accept",
    "content-type",
    "cookie",
    "origin",
    "x-csrf-token",
    "x-order-tracking-token",
    "x-razorpay-signature",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const method = request.method.toUpperCase();
  const body =
    method === "GET" || method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  try {
    const upstream = await fetch(upstreamUrl, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
    });
    const responseHeaders = new Headers();
    for (const name of [
      "content-type",
      "cache-control",
      "retry-after",
      "www-authenticate",
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) {
      responseHeaders.append("set-cookie", cookie);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { code: "API_UNAVAILABLE", message: "The application API is unavailable." },
      { status: 503 },
    );
  }
}

export const GET = proxyApiRequest;
export const HEAD = proxyApiRequest;
export const POST = proxyApiRequest;
export const PATCH = proxyApiRequest;
export const DELETE = proxyApiRequest;
export const OPTIONS = proxyApiRequest;
