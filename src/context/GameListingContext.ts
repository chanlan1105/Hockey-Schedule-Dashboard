import { createContext } from "react";

type GameListingContextType = {
    /** Whether games at this location should be displayed */
    isChecked: (location: string) => boolean,
    handleToggle: (location: string, value: boolean) => void,
    selectAll: () => void,
    selectHome: () => void,
    selectNone: () => void,
    /** Zone locations for the current time selector (only populated once all games have loaded) */
    homeLocations: string[],
    /** Other locations for the current time selector (only populated once all games have loaded) */
    locations: string[],
    /** true once every game for the current time selector has loaded */
    filtersReady: boolean,
    /** Called by the last game chunk with the complete list of locations */
    onLoaded: (timeSelector: string, locations: string[]) => void
};

const GameListingContext = createContext<GameListingContextType | null>(null);

export default GameListingContext;
