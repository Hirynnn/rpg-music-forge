import { afterEach, describe, expect, it, vi } from 'vitest';
import { RpgDatabase } from './database';
import { MusicBrainzProvider } from './musicCatalog';

describe('MusicBrainz catalog provider', () => {
  let db: RpgDatabase | undefined;
  afterEach(() => { db?.close(); db = undefined; vi.unstubAllGlobals(); });

  async function provider(): Promise<MusicBrainzProvider> {
    db = await RpgDatabase.open(':memory:', ':memory:');
    return new MusicBrainzProvider(db);
  }

  it('skips short searches and maps artist metadata from the provider response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ artists: [{
      id: 'mbid-1', name: 'The Example', disambiguation: 'band', country: 'BR',
      tags: [{ name: 'rock', count: 5 }], genres: [{ name: 'alternative rock' }],
    }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const catalog = await provider();
    expect(await catalog.searchArtists('x')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    const result = await catalog.searchArtists('The Example');
    expect(result[0]).toMatchObject({ name: 'The Example', externalId: 'mbid-1', genres: ['alternative rock'], tags: ['rock'] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('caches normalized artist queries and does not issue a second request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ artists: [{ id: 'mbid-2', name: 'Example' }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const catalog = await provider();
    const first = await catalog.searchArtists('Example Band');
    const second = await catalog.searchArtists(' example band ');
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('maps recording metadata and Cover Art Archive URLs', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ recordings: [{
      id: 'recording-1', title: 'A Song', length: 183000,
      'artist-credit': [{ name: 'Singer', artist: { id: 'artist-1', name: 'Singer' } }],
      releases: [{ id: 'release-1', title: 'Album One' }], tags: [{ name: 'folk' }],
    }] }), { status: 200 })));
    const result = await (await provider()).searchTracks('A Song');
    expect(result[0]).toMatchObject({
      title: 'A Song', artistName: 'Singer', artistExternalId: 'artist-1', albumName: 'Album One', durationMs: 183000,
      coverUrl: 'https://coverartarchive.org/release/release-1/front-250',
    });
  });

  it('retries a transient MusicBrainz 503 once before returning search results', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ recordings: [{
        id: 'recording-recovered', title: 'Recovered Song',
      }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await (await provider()).searchTracks('Recovered Song');
    expect(result[0]?.title).toBe('Recovered Song');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('uses Apple catalog results for artists when MusicBrainz remains unavailable', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{
        artistId: 123,
        artistName: 'Example Artist',
        artistLinkUrl: 'https://music.apple.com/br/artist/example-artist/123',
        primaryGenreName: 'Rock',
      }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await (await provider()).searchArtists('Example Artist');
    expect(result[0]).toMatchObject({
      provider: 'itunes',
      externalId: '123',
      name: 'Example Artist',
      genres: ['Rock'],
      imageUrl: null,
      catalogUrl: 'https://music.apple.com/br/artist/example-artist/123',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[2][0])).toContain('itunes.apple.com/search');
  });

  it('uses Apple catalog results for tracks during the MusicBrainz cooldown', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{
        trackId: 456,
        trackName: 'Example Song',
        artistId: 123,
        artistName: 'Example Artist',
        trackViewUrl: 'https://music.apple.com/br/album/example-song/456',
        collectionId: 789,
        collectionName: 'Example Album',
        primaryGenreName: 'Rock',
        trackTimeMillis: 180000,
      }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await (await provider()).searchTracks('Example Song');
    expect(result[0]).toMatchObject({
      provider: 'itunes',
      externalId: '456',
      title: 'Example Song',
      artistName: 'Example Artist',
      albumName: 'Example Album',
      coverUrl: null,
      durationMs: 180000,
      catalogUrl: 'https://music.apple.com/br/album/example-song/456',
    });
  });

  it('reports HTTP failures without turning them into empty results', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect((await provider()).searchArtists('Example')).rejects.toThrow('busca alternativa também falhou');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
