"use client";

import { isHomeLocation } from "@/lib/gameListing";
import { InternalTimeSelector } from "@/lib/timeSelector";
import { ReactNode, useCallback, useMemo, useState, useTransition } from "react";
import GameListingContext from "@/context/GameListingContext";
import TimeSelector from "../TimeSelector";
import Filters from "./Filters";
import GameTable, { SkeletonRows } from "./GameTable";

/**
 * Location filter state. Locations without an override follow the preset, so locations that
 * appear later (ex. when switching to a longer time range) are handled consistently.
 */
interface LocationFilter {
    preset: "all" | "zone" | "none",
    overrides: { [location: string]: boolean }
}

/**
 * Client-side shell around the game listing. Holds state that must survive time selector changes
 * (location filters, filter panel) and displays a skeleton as soon as a new time selector is clicked.
 */
export default function GameListingShell({ active, children }: { active: InternalTimeSelector, children: ReactNode }) {
    const [isPending, startTransition] = useTransition();

    const [filter, setFilter] = useState<LocationFilter>({ preset: "all", overrides: {} });

    /** The complete list of locations, and the time selector it belongs to */
    const [loaded, setLoaded] = useState<{ key: string, locations: string[] } | null>(null);

    const isChecked = useCallback((location: string) =>
        filter.overrides[location] ?? (filter.preset == "all" || (filter.preset == "zone" && isHomeLocation(location)))
    , [filter]);

    /** Callback to handle individual checkbox toggling */
    const handleToggle = useCallback((location: string, value: boolean) => {
        setFilter(prev => ({ ...prev, overrides: { ...prev.overrides, [location]: value } }));
    }, []);

    const selectAll = useCallback(() => setFilter({ preset: "all", overrides: {} }), []);
    const selectNone = useCallback(() => setFilter({ preset: "none", overrides: {} }), []);
    const selectHome = useCallback(() => setFilter({ preset: "zone", overrides: {} }), []);

    const onLoaded = useCallback((key: string, locations: string[]) => setLoaded({ key, locations }), []);

    const filtersReady = !isPending && loaded?.key == active;

    const [homeLocations, locations] = useMemo(() => {
        const split: [string[], string[]] = [[], []];
        if (filtersReady && loaded)
            loaded.locations.forEach(l => split[isHomeLocation(l) ? 0 : 1].push(l));
        return split;
    }, [filtersReady, loaded]);

    return <GameListingContext value={{ isChecked, handleToggle, selectAll, selectNone, selectHome, homeLocations, locations, filtersReady, onLoaded }}>
        <TimeSelector active={active} startTransition={startTransition} />

        {/* FILTERS */}
        <Filters />

        {/* GAME TABLE */}
        <GameTable>
            {isPending ? <SkeletonRows /> : children}
        </GameTable>
    </GameListingContext>;
}
