/**
 * AniList GraphQL client + TMDb→AniList episode resolution for MegaPlay.
 *
 * SOURCE OF TRUTH: AniList's public GraphQL API (https://graphql.anilist.co,
 * documented at https://docs.anilist.co). Used because MegaPlay's own docs say
 * non-HiAnime websites should "access our server videos by MAL or AniList"
 * IDs — and AniList is the documented public source of those IDs (the same
 * approach the published MegaPlay resolvers use).
 *
 * Everything network-facing lives behind `resolveTmdbToAniList()`; the season/
 * episode mapping below is pure and unit-tested. No credentials required.
 */

export interface AniListTitle {
  romaji?: string | null;
  english?: string | null;
  native?: string | null;
}

export interface AniListEntry {
  id: number;
  idMal: number | null;
  format: string | null;
  episodes: number | null;
  startDate: { year: number | null } | null;
  title: AniListTitle;
  synonyms: string[];
}

const ANILIST_GRAPHQL = "https://graphql.anilist.co";

const ENTRY_FIELDS = `
  id idMal format episodes
  startDate { year }
  title { romaji english native }
  synonyms
`;

const SEARCH_QUERY = `
  query ($search: String) {
    Page(page: 1, perPage: 10) {
      media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
        ${ENTRY_FIELDS}
      }
    }
  }
`;

const RELATIONS_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${ENTRY_FIELDS}
      relations {
        edges {
          relationType
          node { ${ENTRY_FIELDS} }
        }
      }
    }
  }
`;

/** Series-like formats used for TV season mapping (movies/OVAs/specials excluded). */
const SERIES_FORMATS = new Set(["TV", "TV_SHORT", "ONA"]);

export class AniListError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "AniListError";
  }
}

async function anilistQuery<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(ANILIST_GRAPHQL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });
  } catch (err) {
    throw new AniListError(`AniList unreachable: ${err instanceof Error ? err.message : "network error"}`);
  }
  if (!res.ok) throw new AniListError(`AniList responded ${res.status}`, res.status);
  const json = (await res.json()) as { data?: T; errors?: Array<{ message?: string }> };
  if (!json.data || json.errors?.length) {
    throw new AniListError(json.errors?.[0]?.message ?? "AniList query failed");
  }
  return json.data;
}

/* ------------------------------------------------------------------ */
/* Pure mapping helpers (unit-tested; no network)                       */
/* ------------------------------------------------------------------ */

export function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Strip trailing season/ordinal markers so "X Season 2" ≈ "X". */
function stripSeasonSuffix(normalized: string): string {
  return normalized
    .replace(/\b(\d+(st|nd|rd|th) season|season \d+|part \d+|cour \d+|final season|part [a-z]+)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function allTitles(entry: AniListEntry): string[] {
  return [entry.title.romaji, entry.title.english, entry.title.native, ...entry.synonyms]
    .filter((t): t is string => typeof t === "string" && t.length > 0);
}

/** 1 = exact title match, 0.8 = containment, 0.4 = suffix-stripped match, else 0. */
export function titleSimilarity(target: string, entry: AniListEntry): number {
  const norm = normalizeTitle(target);
  const stripped = stripSeasonSuffix(norm);
  let best = 0;
  for (const t of allTitles(entry)) {
    const other = normalizeTitle(t);
    if (!other) continue;
    if (other === norm) best = Math.max(best, 1);
    else if (other === stripped || stripSeasonSuffix(other) === norm) best = Math.max(best, 0.85);
    else if (other.includes(norm) || norm.includes(other)) best = Math.max(best, 0.7);
    else if (stripSeasonSuffix(other) === stripped && stripped) best = Math.max(best, 0.55);
  }
  return best;
}

export function pickBestRoot(
  candidates: AniListEntry[],
  target: { title: string; originalTitle?: string; year?: number; mediaType: "movie" | "tv" },
): AniListEntry | null {
  let best: AniListEntry | null = null;
  let bestScore = -1;
  for (const entry of candidates) {
    const titleScore = Math.max(
      titleSimilarity(target.title, entry),
      target.originalTitle ? titleSimilarity(target.originalTitle, entry) * 0.98 : 0,
    );
    if (titleScore <= 0) continue;
    let score = titleScore * 2;
    const format = entry.format ?? "";
    if (target.mediaType === "movie" && format === "MOVIE") score += 1;
    if (target.mediaType === "tv" && SERIES_FORMATS.has(format)) score += 0.6;
    const year = entry.startDate?.year ?? null;
    if (target.year && year) {
      const diff = Math.abs(target.year - year);
      score += diff === 0 ? 0.5 : diff === 1 ? 0.25 : diff <= 3 ? 0.1 : -0.2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return bestScore >= 1 ? best : null;
}

/**
 * Franchise chain: root + everything reachable through PREQUEL/SEQUEL edges,
 * series-like formats only, ordered by air date. AniList treats sequels as
 * separate entries ("2nd Season" etc.), which is exactly how MegaPlay's
 * per-entry episode numbers are keyed.
 */
export function buildSeriesChain(
  root: AniListEntry,
  related: Map<number, Array<{ relationType: string; node: AniListEntry }>>,
): AniListEntry[] {
  const seen = new Set<number>();
  const queue = [root];
  while (queue.length) {
    const current = queue.shift() as AniListEntry;
    if (seen.has(current.id)) continue;
    seen.add(current.id);
    for (const edge of related.get(current.id) ?? []) {
      if (!["PREQUEL", "SEQUEL"].includes(edge.relationType)) continue;
      if (!SERIES_FORMATS.has(edge.node.format ?? "")) continue;
      if (!seen.has(edge.node.id)) queue.push(edge.node);
    }
  }
  const chain: AniListEntry[] = [];
  for (const id of seen) {
    const entry = id === root.id ? root : flattenEdges(related).get(id);
    if (entry) chain.push(entry);
  }
  return chain.sort((a, b) => {
    const ay = a.startDate?.year ?? 9999;
    const by = b.startDate?.year ?? 9999;
    if (ay !== by) return ay - by;
    return a.id - b.id;
  });
}

function flattenEdges(related: Map<number, Array<{ relationType: string; node: AniListEntry }>>): Map<number, AniListEntry> {
  const out = new Map<number, AniListEntry>();
  for (const edges of related.values()) {
    for (const edge of edges) out.set(edge.node.id, edge.node);
  }
  return out;
}

export interface SeasonPlanInput {
  seasonNumber: number;
  episodeCount: number;
  airYear?: number | null;
}

export interface ChainSpan {
  entry: AniListEntry;
  /** First TMDb episode number that lives in this entry. */
  firstEpisode: number;
  /** Last TMDb episode number that lives in this entry (inclusive). */
  lastEpisode: number;
}

/**
 * Map TMDb seasons onto the franchise chain sequentially: each TMDb season
 * consumes chain entries until its episode count is covered. This handles both
 * 1:1 season↔entry mapping and split-cour shows where one TMDb season spans
 * several AniList entries. Air-year matching realigns the cursor when the
 * chronological order drifts.
 */
export function planSeasonSpans(chain: AniListEntry[], seasons: SeasonPlanInput[]): Map<number, ChainSpan[]> {
  const spans = new Map<number, ChainSpan[]>();
  let cursor = 0;
  const ordered = [...seasons].sort((a, b) => a.seasonNumber - b.seasonNumber);
  for (const season of ordered) {
    if (season.seasonNumber <= 0) continue; // specials are not mapped (documented limitation)
    // TMDb episode numbers restart at 1 in every season; spans below are
    // therefore per-season numbers (a split-cour season still climbs 1..N
    // across its consecutive entries).
    let episodeBase = 1;
    // Air-year realignment: prefer an unconsumed entry whose start year matches.
    if (season.airYear && cursor < chain.length) {
      const atCursor = chain[cursor].startDate?.year ?? null;
      const exact = chain.findIndex(
        (e, i) => i >= cursor && (e.startDate?.year ?? null) === season.airYear,
      );
      if (exact >= 0 && atCursor !== season.airYear && Math.abs((atCursor ?? 0) - (season.airYear ?? 0)) >= 2) {
        cursor = exact;
      }
    }
    const seasonSpans: ChainSpan[] = [];
    let remaining = Math.max(1, season.episodeCount);
    while (remaining > 0 && cursor < chain.length) {
      const entry = chain[cursor];
      const entryCount = Math.max(1, entry.episodes ?? remaining);
      const take = Math.min(remaining, entryCount);
      seasonSpans.push({
        entry,
        firstEpisode: episodeBase,
        lastEpisode: episodeBase + take - 1,
      });
      remaining -= take;
      episodeBase += take;
      if (take >= entryCount) cursor += 1;
      else break; // entry exhausted mid-season shouldn't happen; stop rather than fabricate
    }
    if (seasonSpans.length) spans.set(season.seasonNumber, seasonSpans);
  }
  return spans;
}

export function mapEpisodeToEntry(
  spans: Map<number, ChainSpan[]>,
  seasonNumber: number,
  episodeNumber: number,
): { entry: AniListEntry; episode: number } | null {
  const seasonSpans = spans.get(seasonNumber);
  if (!seasonSpans?.length) return null;
  for (const span of seasonSpans) {
    if (episodeNumber >= span.firstEpisode && episodeNumber <= span.lastEpisode) {
      return { entry: span.entry, episode: episodeNumber - span.firstEpisode + 1 };
    }
  }
  // Beyond the planned range (newly aired episodes after page data was built):
  // continue past the last span with the same cumulative convention.
  const last = seasonSpans[seasonSpans.length - 1];
  if (episodeNumber > last.lastEpisode && seasonSpans.length === 1) {
    const entry = last.entry;
    const entryCount = entry.episodes ?? episodeNumber;
    const offset = episodeNumber - last.firstEpisode;
    if (offset < entryCount) return { entry, episode: offset + 1 };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Resolution (network + pure mapping)                                  */
/* ------------------------------------------------------------------ */

export type TmdbAnimeRequest =
  | {
      mediaType: "movie";
      title: string;
      originalTitle?: string;
      year?: number;
    }
  | {
      mediaType: "tv";
      title: string;
      originalTitle?: string;
      seasons: SeasonPlanInput[];
      seasonNumber: number;
      episodeNumber: number;
    };

export interface AnimeResolution {
  anilistId: number;
  idMal: number | null;
  /** MegaPlay episode number within the resolved AniList entry. */
  episode: number;
  entryTitle: string;
  entryFormat: string | null;
}

interface RelationEdgeFlat {
  relationType: string;
  node: AniListEntry;
}

const resolveCache = new Map<string, AnimeResolution | null>();

function cacheKey(req: TmdbAnimeRequest): string {
  return req.mediaType === "movie"
    ? `movie|${req.title}|${req.year ?? ""}`
    : `tv|${req.title}|${req.seasonNumber}|${req.episodeNumber}`;
}

async function fetchRelations(entryId: number): Promise<RelationEdgeFlat[]> {
  const data = await anilistQuery<{ Media: { relations: { edges: RelationEdgeFlat[] } } | null }>(
    RELATIONS_QUERY,
    { id: entryId },
  );
  return data.Media?.relations.edges ?? [];
}

/**
 * Resolve a TMDb anime title (and episode) to the AniList entry + episode
 * number that MegaPlay's documented `/stream/ani/{id}/{ep}/{lang}` endpoint
 * expects. Returns null when nothing confidently matches — callers must show
 * an error state, never fall back to another provider.
 */
export async function resolveTmdbToAniList(req: TmdbAnimeRequest): Promise<AnimeResolution | null> {
  const key = cacheKey(req);
  if (resolveCache.has(key)) return resolveCache.get(key) ?? null;

  const result = await resolveUncached(req);
  resolveCache.set(key, result);
  return result;
}

async function resolveUncached(req: TmdbAnimeRequest): Promise<AnimeResolution | null> {
  const search = await anilistQuery<{ Page: { media: AniListEntry[] } }>(SEARCH_QUERY, {
    search: req.title,
  });
  const candidates = search.Page?.media ?? [];
  if (!candidates.length && req.originalTitle && req.originalTitle !== req.title) {
    const alt = await anilistQuery<{ Page: { media: AniListEntry[] } }>(SEARCH_QUERY, {
      search: req.originalTitle,
    });
    candidates.push(...(alt.Page?.media ?? []));
  }
  const root = pickBestRoot(candidates, {
    title: req.title,
    originalTitle: req.originalTitle,
    year: req.mediaType === "movie" ? req.year : undefined,
    mediaType: req.mediaType,
  });
  if (!root) return null;

  if (req.mediaType === "movie") {
    return {
      anilistId: root.id,
      idMal: root.idMal,
      episode: 1,
      entryTitle: root.title.english ?? root.title.romaji ?? String(root.id),
      entryFormat: root.format,
    };
  }

  // TV: build the franchise chain so TMDb seasons map onto sequel entries.
  const related = new Map<number, RelationEdgeFlat[]>();
  related.set(root.id, await fetchRelations(root.id));
  const toFetch = related
    .get(root.id)!
    .filter((e) => ["PREQUEL", "SEQUEL"].includes(e.relationType))
    .map((e) => e.node.id);
  for (const id of toFetch.slice(0, 8)) {
    if (!related.has(id)) related.set(id, await fetchRelations(id));
  }
  const chain = buildSeriesChain(root, related);
  const spans = planSeasonSpans(chain, req.seasons);
  const mapped = mapEpisodeToEntry(spans, req.seasonNumber, req.episodeNumber);
  if (!mapped) return null;
  return {
    anilistId: mapped.entry.id,
    idMal: mapped.entry.idMal,
    episode: mapped.episode,
    entryTitle: mapped.entry.title.english ?? mapped.entry.title.romaji ?? String(mapped.entry.id),
    entryFormat: mapped.entry.format,
  };
}

/** Test seam: drop the memoized resolutions. */
export function clearAniListCache(): void {
  resolveCache.clear();
}
