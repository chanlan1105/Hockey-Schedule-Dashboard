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
export function formatCategory(divisionName: string, levelName: string) {
    return `${divisionName.replace("oins de ", "").replace(" ans", "")} ${levelName}`;
}

/**
 * Splits a category into its division and class, ex. `M18 AA F.` → `["M18", "AA F."]`
 */
export function splitCategory(category: string): [string, string] {
    const i = category.indexOf(" ");
    return i == -1 ? [category, ""] : [category.slice(0, i), category.slice(i + 1)];
}

/**
 * Normalizes a string for searching: lowercase, with accents removed (`Montréal` → `montreal`)
 */
export function normalizeSearch(s: string) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
