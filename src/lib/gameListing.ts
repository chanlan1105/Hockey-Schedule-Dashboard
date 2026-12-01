import dayjs from "dayjs"
import { JSX, ReactNode } from "react"

/**
 * Required options to display game listings on frontend UI
 */
export interface GameEntryOptions {
    /** The date and time of the game, formatted in human-readable format */
    datetime: JSX.Element,
    /** The game number as a string or number */
    gameNum: string | number,
    /** Category, ex. MD AA */
    category: string,
    /** Location */
    location: string,
    /** The visiting team */
    visitor: string,
    /** The local team */
    local: string,
    /** Link to the game sheet if available */
    gameSheet?: ReactNode
}

/**
 * Fields required to represent a game internally
 */
export interface GameDataFields {
    id?: number,
    date_time: dayjs.Dayjs,
    gameNumber: number,
    divisionName: string,
    levelName: string,
    locationName: string,
    /** The city of the arena, if known */
    locationCity?: string,
    awayTeamName: string,
    homeTeamName: string,
    tournamentId?: scoresheetsTournaments
    leagueId?: spordlePageLeagues
}

/**
 * A location, as displayed in the location filter
 */
export interface LocationInfo {
    name: string,
    /** The city of the arena, if known */
    city?: string
}

/**
 * Internal representation of a game, where the dayjs `date_time` has been flattened to a string
 */
export interface FlatGameDataFields extends Omit<GameDataFields, "date_time"> {
    flat_date: string,
    flat_time: string
}

/**
 * Fields required to extract from Scoresheets.ca API to construct a Game using GameDataFields
 */
export interface ScoresheetsAPI_Fields {
    game_date: string,
    startTime: string,
    gameNumber: number,
    divisionName: string,
    levelName: string,
    locationName: string,
    awayTeamName: string,
    homeTeamName: string,
    tournamentId: scoresheetsTournaments
}

/**
 * Enum of URL encoded tournaments/leagues from scoresheets.ca to pull data from
 */
export enum scoresheetsTournaments {
    // GrandMontreal = 15,
    // CHL = 18,
    // LRLSL = 20,
    // CHL_Series = 22,
    // GrandMontreal_Series = 25,
    // LSL_Regionals = 26
};

/**
 * Enum of Spordle Page leagues to pull data from
 */
export enum spordlePageLeagues {
    LQHF = 8508,
    LHEQF = 9176,
    LRLSL = 5956,
    LHGM = 6082,
    DDO_M15_Tournament = 8083,
    DDO_M11_M17_Tournament = 8081,
    PFDS_Tournament = 8080,
};

const homeLocationRegex = /^cc-ddo-[1-3]$|^pierrefonds-[1-4]$|^v-lecavalier$/i;

/**
 * @param location The location name
 * @returns true if the location is one of the zone (home) locations
 */
export function isHomeLocation(location: string) {
    return homeLocationRegex.test(location);
}

/**
 * @returns The displayed category of a game, ex. `M11 B` or `M18 AA F.`
 */
export function formatCategory(divisionName: string, className: string) {
    const division = divisionName.replace("oins de ", "").replace(" ans", "");
    // A division without a class (ex. M9) has no class name, so omit the trailing space
    return [division, className].filter(Boolean).join(" ");
}

/**
 * Splits a category into its division and class, ex. `M18 AA F.` → `["M18", "AA F."]`
 */
export function splitCategory(category: string): [string, string] {
    const i = category.indexOf(" ");
    return i == -1 ? [category, ""] : [category.slice(0, i), category.slice(i + 1)];
}

/**
 * @returns A sort key for a division: `M` divisions by number, then Junior, then Senior, then any other division alphabetically
 */
function divisionRank(division: string): [number, number] {
    const m = /^M(\d{1,2})$/.exec(division);
    if (m) return [0, Number(m[1])];
    if (division == "Junior") return [1, 0];
    if (division == "Senior") return [2, 0];
    return [3, 0];
}

/**
 * @returns The parts of a class used for sorting, ex. `AA F.` → `{ letters: "AA", female: true }`
 */
function parseClass(cls: string) {
    return {
        letters: cls.replace(/ ?F\.$/, ""),
        female: /(^| )F\.$/.test(cls)
    };
}

/**
 * Comparator for the classes of one division. Divisions with no class (ex. `M9`) come first,
 * then triple, double and single letters, mixed before female, then sorted alphabetically.
 */
function compareClasses(a: string, b: string) {
    const x = parseClass(a);
    const y = parseClass(b);

    return Number(x.letters != "") - Number(y.letters != "")
        || y.letters.length - x.letters.length
        || Number(x.female) - Number(y.female)
        || x.letters.localeCompare(y.letters);
}

/**
 * Comparator for displayed categories, ex. `M9`, `M11 AAA`, `Junior AA F.`.
 * Orders by division (see `divisionRank`), then by class (see `compareClasses`).
 */
export function compareCategories(a: string, b: string) {
    const [divisionA, classA] = splitCategory(a);
    const [divisionB, classB] = splitCategory(b);
    const [groupA, numberA] = divisionRank(divisionA);
    const [groupB, numberB] = divisionRank(divisionB);

    return groupA - groupB
        || numberA - numberB
        || divisionA.localeCompare(divisionB, undefined, { numeric: true })
        || compareClasses(classA, classB);
}

/**
 * Normalizes a string for searching: lowercase, with accents removed (`Montréal` → `montreal`)
 */
export function normalizeSearch(s: string) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
