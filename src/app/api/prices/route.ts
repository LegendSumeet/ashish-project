import { NextRequest, NextResponse } from "next/server";
import {
  AlbionUpstreamRateLimitError,
  fetchAlbionPrices,
  sanitizeItemId,
  sanitizeServer,
} from "@/lib/albion/client";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawItem = searchParams.get("item") ?? "T4_BAG";
  const rawServer = searchParams.get("server") ?? "west";
  const force = searchParams.get("force") === "1" || searchParams.get("force") === "true";

  let itemId: string;
  try {
    itemId = sanitizeItemId(rawItem);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Invalid item ID",
      },
      { status: 400 }
    );
  }

  const server = sanitizeServer(rawServer);

  try {
    const feed = await fetchAlbionPrices({
      itemId,
      server,
      force,
    });

    const headers = new Headers({
      "Cache-Control": "no-store, max-age=0",
      "X-RateLimit-1M-Remaining": String(feed.rateLimit.window1mRemaining),
      "X-RateLimit-5M-Remaining": String(feed.rateLimit.window5mRemaining),
    });

    if (feed.rateLimit.blockedUntil) {
      headers.set("RateLimit-Reset", String(Math.ceil(feed.rateLimit.blockedUntil / 1000)));
    }

    return NextResponse.json(feed, { status: 200, headers });
  } catch (err) {
    if (err instanceof AlbionUpstreamRateLimitError) {
      const retryAfterSeconds = err.resetAtMs
        ? Math.max(1, Math.ceil((err.resetAtMs - Date.now()) / 1000))
        : 60;

      const headers = new Headers({
        "Cache-Control": "no-store, max-age=0",
        "Retry-After": String(retryAfterSeconds),
      });
      if (err.resetAtMs) {
        headers.set("RateLimit-Reset", String(Math.ceil(err.resetAtMs / 1000)));
      }

      return NextResponse.json(
        {
          error: err.message,
          resetAt: err.resetAtMs,
          retryAfterSeconds,
        },
        { status: 429, headers }
      );
    }

    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch live prices from Albion Online Data API.",
      },
      { status: 502 }
    );
  }
}
