"use client";

import { isHomeLocation, LocationInfo } from "@/lib/gameListing";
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

    /** Unchecked categories. Categories not in this set (including ones that appear later) are checked. */
    const [excludedCategories, setExcludedCategories] = useState<Set<string>>(new Set());

    /** The complete list of locations and categories, and the time selector they belong to */
    const [loaded, setLoaded] = useState<{ key: string, locations: LocationInfo[], categories: string[] } | null>(null);

    const isLocationChecked = useCallback((location: string) =>
        filter.overrides[location] ?? (filter.preset == "all" || (filter.preset == "zone" && isHomeLocation(location)))
    , [filter]);

    /** Callback to handle individual checkbox toggling */
    const handleToggle = useCallback((location: string, value: boolean) => {
        setFilter(prev => ({ ...prev, overrides: { ...prev.overrides, [location]: value } }));
    }, []);

    const selectAll = useCallback(() => setFilter({ preset: "all", overrides: {} }), []);
    const selectNone = useCallback(() => setFilter({ preset: "none", overrides: {} }), []);
    const selectHome = useCallback(() => setFilter({ preset: "zone", overrides: {} }), []);

    const isCategoryChecked = useCallback((category: string) => !excludedCategories.has(category), [excludedCategories]);

    const setCategories = useCallback((categories: string[], value: boolean) => {
        setExcludedCategories(prev => {
            const next = new Set(prev);
            categories.forEach(c => value ? next.delete(c) : next.add(c));
            return next;
        });
    }, []);

    const selectAllCategories = useCallback(() => setExcludedCategories(new Set()), []);
    const selectNoCategories = useCallback(() => setCategories(loaded?.categories ?? [], false), [loaded, setCategories]);

    const onLoaded = useCallback((key: string, locations: LocationInfo[], categories: string[]) => setLoaded({ key, locations, categories }), []);

    const filtersReady = !isPending && loaded?.key == active;

    const [homeLocations, locations] = useMemo(() => {
        const split: [LocationInfo[], LocationInfo[]] = [[], []];
        if (filtersReady && loaded)
            loaded.locations.forEach(l => split[isHomeLocation(l.name) ? 0 : 1].push(l));
        return split;
    }, [filtersReady, loaded]);

    const categories = filtersReady && loaded ? loaded.categories : [];

    return <GameListingContext value={{
        isLocationChecked, handleToggle, selectAll, selectNone, selectHome, homeLocations, locations,
        isCategoryChecked, setCategories, selectAllCategories, selectNoCategories, categories,
        filtersReady, onLoaded
    }}>
        <TimeSelector active={active} startTransition={startTransition} />

        {/* FILTERS */}
        <Filters />

        {/* GAME TABLE */}
        <GameTable>
            {isPending ? <SkeletonRows /> : children}
        </GameTable>
    </GameListingContext>;
}
