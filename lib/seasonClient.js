/* Client-side episode lookup for one TV season. Results stay in memory so
   moving between seasons is instant after the first visit. */

const cache = new Map();

export function fetchTvSeason(showId, season) {
  const key = `${showId}:${season}`;

  if (cache.has(key)) return cache.get(key);

  const request = fetch(
    `/api/tv-season?showId=${encodeURIComponent(showId)}&season=${encodeURIComponent(season)}`
  )
    .then(async (response) => {
      if (!response.ok) throw new Error("Season request failed");
      const data = await response.json();
      return Array.isArray(data.episodes) ? data.episodes : [];
    })
    .catch((error) => {
      cache.delete(key);
      throw error;
    });

  cache.set(key, request);
  return request;
}

export function seasonCacheKey(showId, season) {
  return `${showId}:${season}`;
}

export function primeTvSeason(showId, season, episodes) {
  if (!Array.isArray(episodes)) return;
  cache.set(seasonCacheKey(showId, season), Promise.resolve(episodes));
}
