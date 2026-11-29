import GameListing from "@/components/GameListing/GameListing";
import GameListingShell from "@/components/GameListing/GameListingShell";
import { SkeletonRows } from "@/components/GameListing/GameTable";
import { InternalTimeSelector, isInternalTimeSelector } from "@/lib/timeSelector";
import { SearchParams } from "next/dist/server/request/search-params";
import { Suspense } from "react";

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const timeSelectorParam = ((await searchParams).timeSelector as string) ?? "today";
    const timeSelector: InternalTimeSelector = isInternalTimeSelector(timeSelectorParam) ? timeSelectorParam : "today";

    return (
        <main className="mx-auto container xs:px-4 lg:px-12">
            <GameListingShell active={timeSelector}>
                <Suspense key={timeSelector} fallback={<SkeletonRows />}>
                    <GameListing timeSelector={timeSelector}></GameListing>
                </Suspense>
            </GameListingShell>
        </main>
    );
}
