import { FlatGameDataFields, formatCategory, GameDataFields, LocationInfo, ScoresheetsAPI_Fields, scoresheetsTournaments, spordlePageLeagues } from "@/lib/gameListing";
import { API_timeSelector, InternalTimeSelector } from "@/lib/timeSelector";
import { Suspense } from "react";
import { GameRows, LoadComplete, SkeletonRows } from "./GameTable";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import Heap from "heap-js";

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Represents a node in the min-heap of game listings across multiple tournaments.
*/
interface HeapNode {
    /** The current game to be compared and sorted. */
    game: GameDataFields,
    /** A reference to the source array of games this specific game belongs to. */
    games: GameDataFields[],
    /** The index of the next game in the array */
    nextIdx: number
}

/**
 * Windows of Spordle games (`[skip, limit]`), fetched concurrently and displayed in order.
 * The first window is small so that the first games display quickly.
 * Note: `limit` is required, otherwise the Spordle API caps the result at 100 games when `skip` is set.
 */
const SPORDLE_WINDOWS: [number, number][] = [[0, 100], [100, 400], [500, 1500], [2000, 3000], [5000, 100000]];

/**
 * Promises for all game data for one time selector, created once per request.
 */
interface GameSources {
    /** One promise per entry in `SPORDLE_WINDOWS`, each sorted by start time */
    spordle: Promise<GameDataFields[]>[],
    /** All scoresheets.ca games, sorted by start time */
    scoresheets: Promise<GameDataFields[]>
}

/**
 * Merges multiple arrays of games, each sorted by start time, into one sorted array.
 * @param lists The sorted arrays of games
 * @returns The merged, sorted array of games
 */
function mergeSorted(lists: GameDataFields[][]) {
    // Create a min-heap storing the next available game for each tournament
    const heap = new Heap<HeapNode>((a, b) =>
        a.game.date_time.isBefore(b.game.date_time) ? -1 : 1
    );

    // Push the first game from each tournament to the heap
    lists.forEach(games => {
        if (games.length) {
            const game = games[0];
            heap.push({
                game,
                games,
                nextIdx: 1
            });
        }
    });

    // Now populate an array from the min-heap
    const sortedGames: GameDataFields[] = [];
    while (!heap.isEmpty()) {
        // Add the next game to the sorted array.
        const { game, games, nextIdx } = heap.poll()!;
        sortedGames.push(game);

        // Check the array of games from the tournament we just pulled from.
        // If there are games remaining in it, add the next one to the min-heap.
        if (nextIdx < games.length) {
            const nextGame = games[nextIdx];
            heap.push({
                game: nextGame,
                games,
                nextIdx: nextIdx + 1
            });
        }
    }

    return sortedGames;
}

/**
 * Fetches games from all specified scoresheets.ca leagues/tournaments.
 * @param timeSelector The time filter to search for
 * @param tournaments The scoresheets.ca leagues/tournaments to search through
 * @returns The game data, sorted by start time
 */
async function fetchScoresheets(timeSelector: InternalTimeSelector, tournaments: scoresheetsTournaments[]) {
    const scoresheetsRequests = tournaments.map(tournament =>
        fetch("https://scoresheets.ca/classes/TournamentPublicData.php", {
            "headers": {
                "accept": "application/json, text/javascript, */*; q=0.01",
                "accept-language": "en-US,en;q=0.9,fr-CA;q=0.8,fr;q=0.7,es-US;q=0.6,es;q=0.5",
                "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
                "sec-ch-ua": "\"Chromium\";v=\"140\", \"Not=A?Brand\";v=\"24\", \"Google Chrome\";v=\"140\"",
                "sec-ch-ua-mobile": "?0",
                "sec-ch-ua-platform": "\"Windows\"",
                "sec-fetch-dest": "empty",
                "sec-fetch-mode": "cors",
                "sec-fetch-site": "same-origin",
                "x-requested-with": "XMLHttpRequest",
                "cookie": "_ga=GA1.1.1527184177.1757463976; PHPSESSID=1a440c128e9e2240fad8a36fd7114e9c; _ga_QQ1YRY8RZ0=GS2.1.s1760133614$o12$g1$t1760133639$j35$l0$h0"
            },
            "body": `filterBy=tournament&filterRange=${API_timeSelector[timeSelector]}&getTournamentGameList=TournamentPublicData&divisionId=-1&tournamentId=${tournament}&levelId=-1&sortingColumn=date&sortingOrder=asc&searchInp=`,
            "method": "POST"
        }).then(async res => {
            const rawText = await res.text();

            try {
                const data = JSON.parse(rawText);
                if (data.resp)
                    // Extract the required fields from the scoresheets.ca data
                    // and parse the game's timestamp
                    return data.data.map(({
                        game_date,
                        startTime,
                        gameNumber,
                        divisionName,
                        levelName,
                        locationName,
                        awayTeamName,
                        homeTeamName,
                        tournamentId
                    }: ScoresheetsAPI_Fields) => ({
                        date_time: dayjs(`${game_date} ${startTime}`),
                        gameNumber,
                        divisionName,
                        levelName,
                        locationName,
                        awayTeamName,
                        homeTeamName,
                        tournamentId
                    })) as GameDataFields[];
                else
                    return [];
            }
            catch (err) {
                if (rawText.includes(`"resp":false`)) {
                    // No games on this day.
                    return [];
                }
                else {
                    throw new Error(
                        err instanceof Error ? err.message :
                        typeof err == "string" ? err : "JSON parse error",
                        { cause: err }
                    );
                }
            }
        })
    );

    return mergeSorted(await Promise.all(scoresheetsRequests));
}

/**
 * @param timeSelector The time filter to search for
 * @returns The `[start, end]` dates (inclusive) to pass to the Spordle API
 */
function spordleDateRange(timeSelector: InternalTimeSelector) {
    const dateFilter = [];

    // All date math is done in Eastern time (Toronto), since the season and the games are
    // scheduled by Toronto wall-clock dates, not UTC
    const now = dayjs().tz("America/Toronto");

    // Adjust Spordle filter based on currently selected timeSelector
    if (timeSelector == "last7") {
        dateFilter[0] = now.subtract(7, "day").format("YYYY-MM-DD");
        dateFilter[1] = now.format("YYYY-MM-DD");
    }
    else if (timeSelector == "all") {
        // Check if we are in the second half of the season (April or earlier). If this is the
        // case, then we need to roll back the date to the previous year
        dateFilter[0] = now.subtract(now.get("month") <= 3 ? 1 : 0, "year").set("month", 7).set("date", 1).format("YYYY-MM-DD");

        // Also, if we are NOT in the second half of the season (April or earlier), then we
        // need to roll forward the end date to the next year
        dateFilter[1] = now.add(now.get("month") <= 4 ? 0 : 1, "year").set("month", 3).set("date", 30).format("YYYY-MM-DD");
    }
    else {
        // Set the start date to today.
        dateFilter[0] = now.format("YYYY-MM-DD");

        if (timeSelector == "today")
            dateFilter[1] = now.format("YYYY-MM-DD");
        else if (timeSelector == "next7")
            dateFilter[1] = now.add(7, "days").format("YYYY-MM-DD");
        else if (timeSelector == "next30")
            dateFilter[1] = now.add(30, "days").format("YYYY-MM-DD");
        else if (timeSelector == "nextall")
            dateFilter[1] = now.add(now.get("month") <= 4 ? 0 : 1, "year").set("month", 3).set("date", 30).format("YYYY-MM-DD");
    }

    return dateFilter;
}

/**
 * Fetches one window of games from the Spordle Play backend.
 * @param dateRange The `[start, end]` dates to search for
 * @param leagues The Spordle Page leagues to search through
 * @param skip The number of games to skip
 * @param limit The maximum number of games to return
 * @returns The game data, sorted by start time
 */
async function fetchSpordleWindow(dateRange: string[], leagues: spordlePageLeagues[], skip: number, limit: number) {
    const spordleFilter = {
        // Sort by id to break ties, so that windows never overlap or skip games
        order: ["startTime ASC", "id ASC"],
        skip,
        limit,
        where: {
            and: [
                { date: { between: dateRange } },
                { or: leagues.map(league => ({ officeId: league })) }
            ]
        },
        // Only include the fields that are used below, to keep the response small.
        // (Note: a top-level `fields` filter makes the API return an error)
        include: [
            { relation: "surface", scope: { fields: ["id", "alias", "name", "venueId"], include: [{ relation: "venue", scope: { fields: ["id", "name", "city"] } }] } },
            { relation: "category", scope: { fields: ["id", "i18n", "gender"] } },
            { relation: "homeTeam", scope: { fields: ["id", "shortName"] } },
            { relation: "awayTeam", scope: { fields: ["id", "shortName"] } }
        ]
    };

    const res = await fetch(`https://pub-api.play.spordle.com/api/sp/games?filter=${encodeURIComponent(JSON.stringify(spordleFilter))}`, {
        method: 'GET',
        headers: {
            'accept': 'application/json, text/plain, */*',
            'accept-language': 'fr;en',
            'authorization': 'API-Key f08ed9064e3cdc382e6abb305ff543d0150fb52f',
            'origin': 'https://page.spordle.com',
            'referer': 'https://page.spordle.com/',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36',
            'x-page-type': 'LEAGUE'
        }
    });
    const rawText = await res.text();

    try {
        const data = JSON.parse(rawText);

        return data.map((d: any) => ({
            id: d.id,
            date_time: dayjs(d.startTime),
            gameNumber: d.number,
            divisionName: d.category.i18n.fr.name.split(" ")[0],
            levelName: `${d.category.i18n.fr.name.split(" ")[1]}${d.category.gender.toLowerCase() == "female" ? " F." : ""}`,
            locationName: d.surface.alias ?? `${d.surface.venue.name.replace(/ar(e|é)na /i, "")} ${d.surface.name.replace(/glace /i, "")}`,
            locationCity: d.surface.venue?.city ?? undefined,
            awayTeamName: d.awayTeam?.shortName,
            homeTeamName: d.homeTeam?.shortName,
            leagueId: d.officeId
        })) as GameDataFields[];
    }
    catch (err) {
        throw new Error(
            err instanceof Error ? err.message :
            typeof err == "string" ? err : "JSON parse error",
            { cause: err }
        );
    }
}

/**
 * Flattens the dayjs `date_time` of each game into Eastern time date and time strings
 */
function flatten(games: GameDataFields[]): FlatGameDataFields[] {
    return games.map(({ date_time, ...game }) => ({
        ...game,
        flat_date: date_time.tz("America/Toronto").format("YYYY-MM-DD"),
        flat_time: date_time.tz("America/Toronto").format("HH:mm")
    }));
}

/**
 * Displays one window of games, then (if there are more) the next window inside its own Suspense boundary.
 * The last window also reports the complete list of locations, which enables the filters.
 * @param after The timestamp of the last game in the previous window (null for the first window)
 */
async function GameChunk({ sources, timeSelector, index, after }: { sources: GameSources, timeSelector: InternalTimeSelector, index: number, after: number | null }) {
    const [page, scoresheets] = await Promise.all([sources.spordle[index], sources.scoresheets]);

    // A window that isn't full means there are no more games after it
    const isLast = index == SPORDLE_WINDOWS.length - 1 || page.length < SPORDLE_WINDOWS[index][1];
    const until = isLast ? Infinity : page[page.length - 1].date_time.valueOf();

    // Merge in the scoresheets.ca games that fall within this window's time span
    const scoresheetsInWindow = scoresheets.filter(({ date_time }) =>
        (after === null || date_time.valueOf() > after) && date_time.valueOf() <= until
    );
    const games = flatten(mergeSorted([page, scoresheetsInWindow]));

    if (isLast) {
        // All previous windows have already resolved at this point
        const allSpordle = await Promise.all(sources.spordle.slice(0, index + 1));
        const allGames = allSpordle.flat().concat(scoresheets);

        // Unique locations, keeping the first known city for each
        const cities = new Map<string, string | undefined>();
        allGames.forEach(({ locationName, locationCity }) => {
            if (!cities.get(locationName)) cities.set(locationName, locationCity);
        });
        const locations: LocationInfo[] = [...cities.keys()].sort().map(name => ({ name, city: cities.get(name) }));

        const categories = [...new Set(allGames.map(({ divisionName, levelName }) => formatCategory(divisionName, levelName)))]
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

        return <>
            <GameRows gameDataJSON={games} />
            <LoadComplete timeSelector={timeSelector} locations={locations} categories={categories} />
        </>;
    }

    return <>
        <GameRows gameDataJSON={games} />
        <Suspense fallback={<SkeletonRows n={3} />}>
            <GameChunk sources={sources} timeSelector={timeSelector} index={index + 1} after={until} />
        </Suspense>
    </>;
}

export default function GameListing({ timeSelector }: { timeSelector: InternalTimeSelector }) {
    const tournaments = Object.values(scoresheetsTournaments).filter(v => typeof v === 'number') as scoresheetsTournaments[];
    const leagues = Object.values(spordlePageLeagues).filter(v => typeof v === 'number') as spordlePageLeagues[];
    const dateRange = spordleDateRange(timeSelector);

    // Start every request at once; each chunk awaits only the ones it needs
    const sources: GameSources = {
        spordle: SPORDLE_WINDOWS.map(([skip, limit]) => fetchSpordleWindow(dateRange, leagues, skip, limit)),
        scoresheets: fetchScoresheets(timeSelector, tournaments)
    };

    // Windows after the last non-empty one are never awaited; avoid unhandled rejection warnings for them
    sources.spordle.forEach(p => p.catch(() => {}));

    return <GameChunk sources={sources} timeSelector={timeSelector} index={0} after={null} />;
}
