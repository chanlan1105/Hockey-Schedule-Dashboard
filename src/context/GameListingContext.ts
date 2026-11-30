import { LocationInfo } from "@/lib/gameListing";
import { createContext } from "react";

type GameListingContextType = {
    /** Whether games at this location should be displayed */
    isLocationChecked: (location: string) => boolean,
    handleToggle: (location: string, value: boolean) => void,
    selectAll: () => void,
    selectHome: () => void,
    selectNone: () => void,
    /** Zone locations for the current time selector (only populated once all games have loaded) */
    homeLocations: LocationInfo[],
    /** Other locations for the current time selector (only populated once all games have loaded) */
    locations: LocationInfo[],
    /** Whether games in this category (ex. `M11 B`) should be displayed */
    isCategoryChecked: (category: string) => boolean,
    /** Checks or unchecks the given categories */
    setCategories: (categories: string[], value: boolean) => void,
    selectAllCategories: () => void,
    selectNoCategories: () => void,
    /** Categories for the current time selector, sorted (only populated once all games have loaded) */
    categories: string[],
    /** true once every game for the current time selector has loaded */
    filtersReady: boolean,
    /** Called by the last game chunk with the complete list of locations and categories */
    onLoaded: (timeSelector: string, locations: LocationInfo[], categories: string[]) => void
};

const GameListingContext = createContext<GameListingContextType | null>(null);

export default GameListingContext;
