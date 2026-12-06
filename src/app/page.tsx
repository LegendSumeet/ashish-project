import { Suspense } from "react";
import { connection } from "next/server";
import { MarketDashboard } from "@/components/market/market-dashboard";
import { fetchAlbionPrices } from "@/lib/albion/client";
import type { PriceFeedResponse } from "@/lib/albion/types";

async function LiveMarketLoader() {
  await connection();

  let initialFeed: PriceFeedResponse | null = null;
  let initialError: string | null = null;

  try {
    initialFeed = await fetchAlbionPrices({
      itemId: "T4_BAG",
      server: "west",
    });
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Unable to reach Albion Online Data API on initial render.";
  }

  return <MarketDashboard initialFeed={initialFeed} initialError={initialError} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<MarketDashboard initialFeed={null} />}>
      <LiveMarketLoader />
    </Suspense>
  );
}
