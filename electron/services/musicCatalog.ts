import { MusicArtistSelection, MusicTrackSelection } from '../../shared/types';
import { RpgDatabase } from './database';

export interface MusicProviderInfo {
  id: 'musicbrainz';
  name: string;
  requiresAuth: boolean;
  rateLimitDescription: string;
  attributionText: string;
  docsUrl: string;
}

export interface MusicCatalogProvider {
  getInfo(): MusicProviderInfo;
  searchArtists(query: string): Promise<MusicArtistSelection[]>;
  searchTracks(query: string): Promise<MusicTrackSelection[]>;
  testConnection(): Promise<{ ok: boolean; message: string }>;
}

const MB_BASE = 'https://musicbrainz.org/ws/2';
const APPLE_SEARCH_URL = 'https://itunes.apple.com/search';
const USER_AGENT = 'RPGMusicForge/1.0.0 (https://github.com/Hirynnn/rpg-music-forge)';
const MIN_REQUEST_INTERVAL_MS = 1050;
const MIN_APPLE_REQUEST_INTERVAL_MS = 3100;
const MAX_TRANSIENT_RETRIES = 1;
const MUSICBRAINZ_COOLDOWN_MS = 30_000;

class MusicBrainzUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MusicBrainzUnavailableError';
  }
}

interface MbArtist {
  id: string;
  name: string;
  disambiguation?: string;
  country?: string;
  tags?: Array<{ name: string; count?: number }>;
  genres?: Array<{ name: string; count?: number }>;
}

interface MbRecording {
  id: string;
  title: string;
  length?: number;
  'artist-credit'?: Array<{
    name?: string;
    artist?: { id: string; name: string };
  }>;
  releases?: Array<{
    id: string;
    title: string;
  }>;
  tags?: Array<{ name: string; count?: number }>;
}

interface AppleArtist {
  artistId: number;
  artistName: string;
  artistLinkUrl?: string;
  primaryGenreName?: string;
}

interface AppleTrack {
  trackId: number;
  trackName: string;
  artistId: number;
  artistName: string;
  artistViewUrl?: string;
  trackViewUrl?: string;
  collectionId?: number;
  collectionName?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
}

export class MusicBrainzProvider implements MusicCatalogProvider {
  private db: RpgDatabase;
  private lastRequestAt = 0;
  private queue: Promise<void> = Promise.resolve();
  private lastAppleRequestAt = 0;
  private appleQueue: Promise<void> = Promise.resolve();
  private musicBrainzUnavailableUntil = 0;

  constructor(db: RpgDatabase) {
    this.db = db;
  }

  getInfo(): MusicProviderInfo {
    return {
      id: 'musicbrainz',
      name: 'MusicBrainz + Apple Search API (contingência)',
      requiresAuth: false,
      rateLimitDescription: 'MusicBrainz: 1 requisição/s. Apple Search API: aproximadamente 20/min. Fila e cache locais.',
      attributionText: 'Metadados do MusicBrainz (CC0 / Open Data); em indisponibilidade, catálogo Apple/iTunes com link para a loja. Capas não são exibidas no fallback Apple.',
      docsUrl: 'https://musicbrainz.org/doc/MusicBrainz_API',
    };
  }

  private async rateLimitedFetch(url: string): Promise<Response> {
    let release!: () => void;
    const prev = this.queue;
    this.queue = new Promise<void>((res) => {
      release = res;
    });
    await prev;

    try {
      for (let attempt = 0; ; attempt += 1) {
        const elapsed = Date.now() - this.lastRequestAt;
        if (elapsed < MIN_REQUEST_INTERVAL_MS) {
          await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed));
        }
        this.lastRequestAt = Date.now();

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        let response: Response;
        try {
          response = await fetch(url, {
            headers: {
              'User-Agent': USER_AGENT,
              Accept: 'application/json',
            },
            signal: controller.signal,
          });
        } catch (error) {
          if (attempt < MAX_TRANSIENT_RETRIES && !controller.signal.aborted) {
            await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL_MS));
            continue;
          }
          if (controller.signal.aborted) {
            throw new MusicBrainzUnavailableError('A consulta ao MusicBrainz excedeu o tempo limite.');
          }
          throw new MusicBrainzUnavailableError('Não foi possível conectar ao MusicBrainz.');
        } finally {
          clearTimeout(timeout);
        }

        if (response.ok || attempt >= MAX_TRANSIENT_RETRIES || ![429, 500, 502, 503, 504].includes(response.status)) {
          return response;
        }

        const retryAfter = response.headers.get('Retry-After');
        const retryAfterMs = retryAfter
          ? Number.isFinite(Number(retryAfter))
            ? Number(retryAfter) * 1000
            : Math.max(0, Date.parse(retryAfter) - Date.now())
          : 0;
        if (retryAfterMs > 5000) return response;
        await response.body?.cancel();
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(MIN_REQUEST_INTERVAL_MS, retryAfterMs))
        );
      }
    } finally {
      release();
    }
  }

  private async appleFetch(url: string): Promise<Response> {
    let release!: () => void;
    const previous = this.appleQueue;
    this.appleQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

    try {
      const elapsed = Date.now() - this.lastAppleRequestAt;
      if (elapsed < MIN_APPLE_REQUEST_INTERVAL_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_APPLE_REQUEST_INTERVAL_MS - elapsed));
      }
      this.lastAppleRequestAt = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Apple Search API respondeu HTTP ${response.status}.`);
        }
        return response;
      } catch (error) {
        if (controller.signal.aborted) throw new Error('A busca alternativa da Apple excedeu o tempo limite.');
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    } finally {
      release();
    }
  }

  private async withAppleFallback<T>(primary: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
    if (Date.now() < this.musicBrainzUnavailableUntil) {
      return fallback();
    }

    try {
      const result = await primary();
      this.musicBrainzUnavailableUntil = 0;
      return result;
    } catch (error) {
      if (!(error instanceof MusicBrainzUnavailableError)) throw error;
      this.musicBrainzUnavailableUntil = Date.now() + MUSICBRAINZ_COOLDOWN_MS;
      try {
        return await fallback();
      } catch (fallbackError) {
        const reason = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
        throw new Error(`${error.message} A busca alternativa também falhou: ${reason}`);
      }
    }
  }

  private async searchAppleArtists(query: string, cacheKey: string): Promise<MusicArtistSelection[]> {
    const cached = this.getCached<MusicArtistSelection[]>(cacheKey);
    if (cached) return cached;

    const params = new URLSearchParams({ term: query, entity: 'musicArtist', limit: '10', country: 'BR' });
    const response = await this.appleFetch(`${APPLE_SEARCH_URL}?${params.toString()}`);
    const data = (await response.json()) as { results?: AppleArtist[] };
    const results: MusicArtistSelection[] = (data.results ?? []).map((artist) => ({
      id: `itunes-artist-${artist.artistId}`,
      provider: 'itunes',
      externalId: String(artist.artistId),
      name: artist.artistName,
      disambiguation: 'Catálogo Apple',
      country: '',
      genres: artist.primaryGenreName ? [artist.primaryGenreName] : [],
      tags: [],
      imageUrl: null,
      catalogUrl: this.safeAppleUrl(artist.artistLinkUrl),
    }));
    this.setCached(cacheKey, 'itunes', 'artist', results);
    return results;
  }

  private async searchAppleTracks(query: string, cacheKey: string): Promise<MusicTrackSelection[]> {
    const cached = this.getCached<MusicTrackSelection[]>(cacheKey);
    if (cached) return cached;

    const params = new URLSearchParams({ term: query, entity: 'song', limit: '10', country: 'BR' });
    const response = await this.appleFetch(`${APPLE_SEARCH_URL}?${params.toString()}`);
    const data = (await response.json()) as { results?: AppleTrack[] };
    const results: MusicTrackSelection[] = (data.results ?? []).map((track) => ({
      id: `itunes-track-${track.trackId}`,
      provider: 'itunes',
      externalId: String(track.trackId),
      title: track.trackName,
      artistName: track.artistName,
      artistExternalId: String(track.artistId),
      albumName: track.collectionName || 'Single / Álbum não informado',
      releaseExternalId: track.collectionId ? String(track.collectionId) : '',
      coverUrl: null,
      genres: track.primaryGenreName ? [track.primaryGenreName] : [],
      tags: [],
      durationMs: track.trackTimeMillis ?? null,
      catalogUrl: this.safeAppleUrl(track.trackViewUrl),
    }));
    this.setCached(cacheKey, 'itunes', 'track', results);
    return results;
  }

  private safeAppleUrl(value?: string): string | null {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'music.apple.com' ? url.toString() : null;
    } catch {
      return null;
    }
  }

  private getCached<T>(cacheKey: string): T | null {
    const row = this.db.get<{ payload_json: string; created_at: string }>(
      'SELECT payload_json, created_at FROM music_cache WHERE cache_key = ?',
      [cacheKey]
    );
    if (!row) return null;
    try {
      return JSON.parse(row.payload_json) as T;
    } catch {
      return null;
    }
  }

  private setCached(
    cacheKey: string,
    provider: 'musicbrainz' | 'itunes',
    kind: 'artist' | 'track',
    payload: unknown
  ): void {
    this.db.run(
      `INSERT INTO music_cache (cache_key, provider, kind, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET provider = excluded.provider, payload_json = excluded.payload_json, created_at = excluded.created_at`,
      [cacheKey, provider, kind, JSON.stringify(payload), new Date().toISOString()]
    );
  }

  async searchArtists(query: string): Promise<MusicArtistSelection[]> {
    const clean = query.trim();
    if (clean.length < 2) return [];

    const cacheKey = `artist:${clean.toLowerCase()}`;
    const appleCacheKey = `artist:apple:${clean.toLowerCase()}`;
    const cached = this.getCached<MusicArtistSelection[]>(cacheKey);
    if (cached) return cached;

    const fetchMusicBrainz = async (): Promise<MusicArtistSelection[]> => {
      const encoded = encodeURIComponent(clean);
      const res = await this.rateLimitedFetch(`${MB_BASE}/artist/?query=${encoded}&fmt=json&limit=10`);
      if (!res.ok) {
        const message = this.describeHttpError(res.status);
        if ([429, 500, 502, 503, 504].includes(res.status)) throw new MusicBrainzUnavailableError(message);
        throw new Error(message);
      }

      const data = (await res.json()) as { artists?: MbArtist[] };
      const results: MusicArtistSelection[] = (data.artists ?? []).map((artist) => {
        const tagList = (artist.tags ?? [])
          .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
          .slice(0, 5)
          .map((tag) => tag.name);
        const genreList = (artist.genres ?? []).map((genre) => genre.name);
        return {
          id: `mb-artist-${artist.id}`,
          provider: 'musicbrainz',
          externalId: artist.id,
          name: artist.name,
          disambiguation: artist.disambiguation ?? '',
          country: artist.country ?? '',
          genres: genreList.length ? genreList : tagList.slice(0, 3),
          tags: tagList,
          imageUrl: null,
          catalogUrl: `https://musicbrainz.org/artist/${encodeURIComponent(artist.id)}`,
        };
      });
      this.setCached(cacheKey, 'musicbrainz', 'artist', results);
      return results;
    };

    return this.withAppleFallback(
      fetchMusicBrainz,
      () => this.searchAppleArtists(clean, appleCacheKey)
    );
  }

  async searchTracks(query: string): Promise<MusicTrackSelection[]> {
    const clean = query.trim();
    if (clean.length < 2) return [];

    const cacheKey = `track:${clean.toLowerCase()}`;
    const appleCacheKey = `track:apple:${clean.toLowerCase()}`;
    const cached = this.getCached<MusicTrackSelection[]>(cacheKey);
    if (cached) return cached;

    const fetchMusicBrainz = async (): Promise<MusicTrackSelection[]> => {
      const encoded = encodeURIComponent(clean);
      const res = await this.rateLimitedFetch(`${MB_BASE}/recording/?query=${encoded}&fmt=json&limit=10`);
      if (!res.ok) {
        const message = this.describeHttpError(res.status);
        if ([429, 500, 502, 503, 504].includes(res.status)) throw new MusicBrainzUnavailableError(message);
        throw new Error(message);
      }

      const data = (await res.json()) as { recordings?: MbRecording[] };
      const results: MusicTrackSelection[] = (data.recordings ?? []).map((recording) => {
        const credit = recording['artist-credit']?.[0];
        const artistName = credit?.artist?.name || credit?.name || 'Artista desconhecido';
        const artistExternalId = credit?.artist?.id || '';
        const release = recording.releases?.[0];
        const releaseId = release?.id || '';
        const tagList = (recording.tags ?? []).slice(0, 5).map((tag) => tag.name);
        return {
          id: `mb-track-${recording.id}`,
          provider: 'musicbrainz',
          externalId: recording.id,
          title: recording.title,
          artistName,
          artistExternalId,
          albumName: release?.title || 'Single / Álbum não informado',
          releaseExternalId: releaseId,
          coverUrl: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-250` : null,
          genres: tagList.slice(0, 3),
          tags: tagList,
          durationMs: recording.length ?? null,
          catalogUrl: `https://musicbrainz.org/recording/${encodeURIComponent(recording.id)}`,
        };
      });
      this.setCached(cacheKey, 'musicbrainz', 'track', results);
      return results;
    };

    return this.withAppleFallback(
      fetchMusicBrainz,
      () => this.searchAppleTracks(clean, appleCacheKey)
    );
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      if (Date.now() >= this.musicBrainzUnavailableUntil) {
        const res = await this.rateLimitedFetch(`${MB_BASE}/artist/?query=metallica&fmt=json&limit=1`);
        if (res.ok) {
          this.musicBrainzUnavailableUntil = 0;
          return { ok: true, message: 'Conexão com MusicBrainz operacional (sem necessidade de login).' };
        }
        if (![429, 500, 502, 503, 504].includes(res.status)) {
          return { ok: false, message: `MusicBrainz retornou status ${res.status}.` };
        }
        this.musicBrainzUnavailableUntil = Date.now() + MUSICBRAINZ_COOLDOWN_MS;
      }

      const params = new URLSearchParams({ term: 'Metallica', entity: 'musicArtist', limit: '1', country: 'BR' });
      await this.appleFetch(`${APPLE_SEARCH_URL}?${params.toString()}`);
      return {
        ok: true,
        message: 'MusicBrainz está indisponível; a busca de contingência Apple está operacional.',
      };
    } catch (err) {
      if (err instanceof MusicBrainzUnavailableError) {
        this.musicBrainzUnavailableUntil = Date.now() + MUSICBRAINZ_COOLDOWN_MS;
        try {
          const params = new URLSearchParams({ term: 'Metallica', entity: 'musicArtist', limit: '1', country: 'BR' });
          await this.appleFetch(`${APPLE_SEARCH_URL}?${params.toString()}`);
          return {
            ok: true,
            message: 'MusicBrainz está indisponível; a busca de contingência Apple está operacional.',
          };
        } catch (fallbackError) {
          const message = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
          return { ok: false, message: `${err.message} A busca alternativa também falhou: ${message}` };
        }
      }
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Sem conexão com a internet.',
      };
    }
  }

  private describeHttpError(status: number): string {
    if (status === 503 || status === 502 || status === 504 || status === 500) {
      return `MusicBrainz está temporariamente indisponível (HTTP ${status}).`;
    }
    if (status === 429) {
      return 'O MusicBrainz limitou temporariamente as pesquisas. Aguarde um pouco e tente novamente.';
    }
    return `Falha ao consultar MusicBrainz (HTTP ${status}).`;
  }
}
