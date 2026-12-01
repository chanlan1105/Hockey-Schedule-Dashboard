import GameListingContext from "@/context/GameListingContext";
import { LocationInfo, normalizeSearch, splitCategory } from "@/lib/gameListing";
import { Button } from "flowbite-react";
import { ReactNode, useContext, useMemo, useState } from "react";

function FilterLabel({
    label, checked, indeterminate = false, onToggle
}: {
    label: string;
    checked: boolean;
    /** Shows the checkbox as partially checked */
    indeterminate?: boolean;
    onToggle: (label: string, value: boolean) => void;
}) {
    return <label className="label">
        <input
            type="checkbox"
            checked={checked}
            ref={el => { if (el) el.indeterminate = indeterminate; }}
            className="checkbox"
            onChange={() => onToggle(label, !checked)}
        />
        {label}
    </label>;
}

function QuickFilters({
    homeLocations, disabled, selectAll, selectNone, selectHome
}: {
    homeLocations: boolean;
    disabled: boolean;
    selectAll: () => void;
    selectNone: () => void;
    selectHome?: () => void;
}) {
    return <div className="text-center mb-3">
        {homeLocations ? <Button color={"alternative"} size="sm" className="inline-flex" disabled={disabled} onClick={selectHome}>Select Zone Locations</Button> : <></>}
        <Button color={"alternative"} size="sm" className="inline-flex" disabled={disabled} onClick={selectAll}>Select All</Button>
        <Button color={"alternative"} size="sm" className="inline-flex" disabled={disabled} onClick={selectNone}>Select None</Button>
    </div>;
}

function FilterFieldset({ legend, children }: { legend: string, children: ReactNode }) {
    return <fieldset className="fieldset bg-gray-50 border-gray-200 dark:bg-gray-800 dark:border-gray-700 rounded-md flex-1 md:max-w-md border p-4 max-h-[20rem] overflow-y-scroll content-start">
        <legend className="fieldset-legend text-gray-600 dark:text-gray-300 px-1">{legend}</legend>
        {children}
    </fieldset>;
}

function LoadingMessage({ children }: { children: ReactNode }) {
    // Filter options are only known once all games have loaded
    return <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
        <span className="loading loading-spinner loading-sm" />
        {children}
    </div>;
}

/**
 * @returns true if the location's short name or city contains the (normalized) query
 */
function matchesSearch({ name, city }: LocationInfo, query: string) {
    return normalizeSearch(name).includes(query) || (city !== undefined && normalizeSearch(city).includes(query));
}

function LocationFilter() {
    const contextValues = useContext(GameListingContext)!;
    const { homeLocations, locations, isLocationChecked, filtersReady, selectAll, selectNone, selectHome, handleToggle } = contextValues;

    const [search, setSearch] = useState("");

    const query = normalizeSearch(search.trim());
    const shownLocations = query ? locations.filter(l => matchesSearch(l, query)) : locations;

    return <FilterFieldset legend="Location">
        <QuickFilters homeLocations={!filtersReady || homeLocations.length != 0} disabled={!filtersReady} selectAll={selectAll} selectHome={selectHome} selectNone={selectNone} />

        {
            !filtersReady ? <LoadingMessage>Loading locations…</LoadingMessage> : <>
                {
                    // Home locations, if any
                    homeLocations.map(({ name }) => <FilterLabel key={name} label={name} checked={isLocationChecked(name)} onToggle={handleToggle} />)
                }

                {
                    // Show divider only if there are home and other locations
                    homeLocations.length && locations.length ? <hr className="border-gray-300 dark:border-gray-700 my-3" /> : <></>
                }

                {
                    // Other locations, if any, with a search box
                    locations.length ? <>
                        <label className="input input-sm w-full bg-white border-gray-300 dark:bg-gray-900 dark:border-gray-600 text-gray-900 dark:text-white mb-1">
                            <svg className="h-[1em] opacity-50" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                <circle cx="11" cy="11" r="8" />
                                <path d="m21 21-4.3-4.3" />
                            </svg>
                            <input type="search" placeholder="Search by name or city" value={search} onChange={e => setSearch(e.target.value)} />
                        </label>

                        {
                            shownLocations.length
                                ? shownLocations.map(({ name }) => <FilterLabel key={name} label={name} checked={isLocationChecked(name)} onToggle={handleToggle} />)
                                : <span className="text-gray-500 dark:text-gray-400">No matching locations</span>
                        }
                    </> : <></>
                }
            </>
        }
    </FilterFieldset>;
}

function CategoryFilter() {
    const contextValues = useContext(GameListingContext)!;
    const { categories, isCategoryChecked, setCategories, selectAllCategories, selectNoCategories, filtersReady } = contextValues;

    // Group categories by division (ex. M11 → [M11 A, M11 B]), keeping the sorted order
    const groups = useMemo(() => {
        const map = new Map<string, string[]>();
        categories.forEach(category => {
            const [division] = splitCategory(category);
            map.set(division, [...(map.get(division) ?? []), category]);
        });
        return [...map];
    }, [categories]);

    const toggleOne = (category: string, value: boolean) => setCategories([category], value);

    // Divisions are collapsed by default; this holds the ones that have been expanded
    const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
    const toggleExpanded = (division: string) => setExpanded(prev => {
        const next = new Set(prev);
        if (next.has(division)) next.delete(division);
        else next.add(division);
        return next;
    });

    return <FilterFieldset legend="Category">
        <QuickFilters homeLocations={false} disabled={!filtersReady} selectAll={selectAllCategories} selectNone={selectNoCategories} />

        {
            !filtersReady ? <LoadingMessage>Loading categories…</LoadingMessage> :
                groups.map(([division, classes]) => {
                    const checkedCount = classes.filter(isCategoryChecked).length;
                    const allChecked = checkedCount == classes.length;
                    const isExpanded = expanded.has(division);

                    return <div key={division} className="flex flex-col gap-1">
                        <div className="flex items-center gap-1">
                            <FilterLabel
                                label={division}
                                checked={allChecked}
                                indeterminate={checkedCount > 0 && !allChecked}
                                // Check every class unless they are all checked already
                                onToggle={() => setCategories(classes, !allChecked)}
                            />
                            <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? "Collapse" : "Expand"} ${division}`}
                                onClick={() => toggleExpanded(division)}
                                className="w-6 h-6 shrink-0 inline-flex items-center justify-center rounded text-gray-500 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 cursor-pointer"
                            >
                                <svg className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="m6 9 6 6 6-6" />
                                </svg>
                            </button>
                        </div>
                        {
                            isExpanded && <div className="ml-6 flex flex-col gap-1">
                                {classes.map(category => <FilterLabel key={category} label={category} checked={isCategoryChecked(category)} onToggle={toggleOne} />)}
                            </div>
                        }
                    </div>;
                })
        }
    </FilterFieldset>;
}

export default function Filters() {
    if (!useContext(GameListingContext)) return;

    return <div className="collapse collapse-arrow border-gray-300 dark:border-gray-700 dark:bg-gray-900 shadow-sm dark:shadow-none border my-4">
        <input type="checkbox" />
        <div className="collapse-title font-semibold flex gap-x-2">
            <svg className="w-6 h-6 text-gray-800 dark:text-white" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" viewBox="0 0 24 24">
                <path d="M5.05 3C3.291 3 2.352 5.024 3.51 6.317l5.422 6.059v4.874c0 .472.227.917.613 1.2l3.069 2.25c1.01.742 2.454.036 2.454-1.2v-7.124l5.422-6.059C21.647 5.024 20.708 3 18.95 3H5.05Z" />
            </svg>
            Filters
        </div>
        <div className="collapse-content">
            <div className="flex flex-col md:flex-row gap-4">
                <LocationFilter />
                <CategoryFilter />
            </div>
        </div>
    </div>
}
