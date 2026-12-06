import { useEffect, useState } from 'react';
import { AlertCircle, Check, Disc3, ExternalLink, Loader2, Music2, RefreshCw, Search, UserCheck, X } from 'lucide-react';
import { MusicArtistSelection, MusicTrackSelection } from '../../../shared/types';
import { GrimoireBadge, GrimoireCard, SecondaryButton, inputClass } from '../../components/GrimoireUI';

export const REQUIRED_ARTISTS = 6;
export const REQUIRED_TRACKS = 7;

export function MusicSelector({
  artists,
  tracks,
  onChangeArtists,
  onChangeTracks,
}: {
  artists: MusicArtistSelection[];
  tracks: MusicTrackSelection[];
  onChangeArtists: (next: MusicArtistSelection[]) => void;
  onChangeTracks: (next: MusicTrackSelection[]) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ArtistAutocompleteBox artists={artists} onChange={onChangeArtists} />
      <TrackAutocompleteBox tracks={tracks} onChange={onChangeTracks} />
    </div>
  );
}

function ArtistAutocompleteBox({
  artists,
  onChange,
}: {
  artists: MusicArtistSelection[];
  onChange: (next: MusicArtistSelection[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MusicArtistSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const runSearch = async (q: string) => {
    if (q.trim().length < 2) {
      setResults([]);
      setError(null);
      setSearchedOnce(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await window.rpgApi.music.searchArtists(q);
      setResults(res);
      setSearchedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na consulta ao catálogo musical.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch(query);
    }, 380);
    return () => clearTimeout(timer);
  }, [query]);

  const addArtist = (artist: MusicArtistSelection) => {
    if (artists.length >= REQUIRED_ARTISTS) return;
    if (artists.some((a) => a.provider === artist.provider && a.externalId === artist.externalId)) return;
    onChange([...artists, artist]);
    setQuery('');
    setResults([]);
    setSearchedOnce(false);
  };

  const removeArtist = (provider: string, externalId: string) => {
    onChange(artists.filter((a) => a.provider !== provider || a.externalId !== externalId));
  };

  const isComplete = artists.length === REQUIRED_ARTISTS;

  return (
    <GrimoireCard className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-[#f2e8d5]">6 Artistas Favoritos</h3>
          <p className="text-xs text-[#9b8f7a]">MusicBrainz com catálogo Apple como contingência</p>
        </div>
        <GrimoireBadge tone={isComplete ? 'emerald' : 'gold'}>
          {artists.length} / {REQUIRED_ARTISTS}
        </GrimoireBadge>
      </div>

      <div className="relative">
        <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#7c705d]" />
        <input
          value={query}
          disabled={isComplete}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isComplete ? 'Limite de 6 artistas atingido' : 'Digite o nome do artista ou banda...'}
          className={`${inputClass} pl-9 pr-9`}
        />
        {loading && <Loader2 className="absolute top-2.5 right-3 h-4 w-4 animate-spin text-[#c89d4a]" />}
      </div>

      {error && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-rose-900/50 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </span>
          <SecondaryButton onClick={() => runSearch(query)} className="px-2 py-1 text-xs">
            <RefreshCw className="h-3 w-3" /> Tentar novamente
          </SecondaryButton>
        </div>
      )}

      {!error && searchedOnce && results.length === 0 && !loading && (
        <p className="mt-2 text-xs text-[#9c907d]">Nenhum artista encontrado para "{query}".</p>
      )}

      {results.length > 0 && !isComplete && (
        <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-[#362f26] bg-[#141210]">
          {results.map((item) => {
            const alreadySelected = artists.some((a) => a.provider === item.provider && a.externalId === item.externalId);
            return (
              <div
                key={item.externalId}
                className="flex items-center border-b border-[#25211b] last:border-b-0"
              >
                <button
                  type="button"
                  disabled={alreadySelected}
                  onClick={() => addArtist(item)}
                  className="flex flex-1 items-center justify-between px-3 py-2.5 text-left text-xs transition-colors hover:bg-[#221e19] disabled:opacity-45"
                >
                  <div>
                    <div className="font-medium text-[#f2e8d5]">
                      {item.name}{' '}
                      {item.country && <span className="text-[11px] text-[#9b8f7a]">({item.country})</span>}
                    </div>
                    {(item.disambiguation || item.genres.length > 0) && (
                      <div className="mt-0.5 text-[11px] text-[#8d816d]">
                        {[item.disambiguation, ...item.genres.slice(0, 2)].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </div>
                  {alreadySelected ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <span className="text-[11px] font-medium text-[#d8b162]">Selecionar</span>
                  )}
                </button>
                {item.catalogUrl && (
                  <a
                    href={item.catalogUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Abrir ${item.name} no catálogo musical`}
                    title="Abrir no catálogo musical"
                    className="px-3 py-2 text-[#a99b84] hover:text-[#e6c073]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {artists.map((artist, index) => (
          <div
            key={`${artist.provider}:${artist.externalId}`}
            className="flex items-center justify-between rounded-lg border border-[#342e25] bg-[#161411] px-3 py-2"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#c89d4a]/15 text-xs font-semibold text-[#e6c073]">
                {index + 1}
              </span>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-medium text-[#f2e8d5]">
                  <UserCheck className="h-3.5 w-3.5 text-[#c89d4a]" />
                  {artist.name}
                </div>
                {artist.genres.length > 0 && (
                  <div className="text-[11px] text-[#8e826e]">{artist.genres.slice(0, 3).join(', ')}</div>
                )}
                {artist.catalogUrl && (
                  <a href={artist.catalogUrl} target="_blank" rel="noreferrer" className="text-[11px] text-[#d8b162] hover:underline">
                    Abrir catálogo
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => removeArtist(artist.provider, artist.externalId)}
              className="rounded p-1 text-[#8e826e] hover:bg-[#2a251e] hover:text-rose-400"
              title="Remover artista"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </GrimoireCard>
  );
}

function TrackAutocompleteBox({
  tracks,
  onChange,
}: {
  tracks: MusicTrackSelection[];
  onChange: (next: MusicTrackSelection[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MusicTrackSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const runSearch = async (q: string) => {
    if (q.trim().length < 2) {
      setResults([]);
      setError(null);
      setSearchedOnce(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await window.rpgApi.music.searchTracks(q);
      setResults(res);
      setSearchedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na consulta ao catálogo musical.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch(query);
    }, 380);
    return () => clearTimeout(timer);
  }, [query]);

  const addTrack = (track: MusicTrackSelection) => {
    if (tracks.length >= REQUIRED_TRACKS) return;
    if (tracks.some((t) => t.provider === track.provider && t.externalId === track.externalId)) return;
    onChange([...tracks, track]);
    setQuery('');
    setResults([]);
    setSearchedOnce(false);
  };

  const removeTrack = (provider: string, externalId: string) => {
    onChange(tracks.filter((t) => t.provider !== provider || t.externalId !== externalId));
  };

  const isComplete = tracks.length === REQUIRED_TRACKS;

  return (
    <GrimoireCard className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-[#f2e8d5]">7 Músicas Favoritas</h3>
          <p className="text-xs text-[#9b8f7a]">Pesquise por título da música ou artista</p>
        </div>
        <GrimoireBadge tone={isComplete ? 'emerald' : 'gold'}>
          {tracks.length} / {REQUIRED_TRACKS}
        </GrimoireBadge>
      </div>

      <div className="relative">
        <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#7c705d]" />
        <input
          value={query}
          disabled={isComplete}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isComplete ? 'Limite de 7 músicas atingido' : 'Digite o nome da música...'}
          className={`${inputClass} pl-9 pr-9`}
        />
        {loading && <Loader2 className="absolute top-2.5 right-3 h-4 w-4 animate-spin text-[#c89d4a]" />}
      </div>

      {error && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-rose-900/50 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </span>
          <SecondaryButton onClick={() => runSearch(query)} className="px-2 py-1 text-xs">
            <RefreshCw className="h-3 w-3" /> Tentar novamente
          </SecondaryButton>
        </div>
      )}

      {!error && searchedOnce && results.length === 0 && !loading && (
        <p className="mt-2 text-xs text-[#9c907d]">Nenhuma música encontrada para "{query}".</p>
      )}

      {results.length > 0 && !isComplete && (
        <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-[#362f26] bg-[#141210]">
          {results.map((item) => {
            const alreadySelected = tracks.some((t) => t.provider === item.provider && t.externalId === item.externalId);
            return (
              <div
                key={item.externalId}
                className="flex items-center border-b border-[#25211b] last:border-b-0"
              >
                <button
                  type="button"
                  disabled={alreadySelected}
                  onClick={() => addTrack(item)}
                  className="flex flex-1 items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-[#221e19] disabled:opacity-45"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded bg-[#26221c] text-[#8d7c60]">
                      {item.coverUrl ? (
                        <img src={item.coverUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Disc3 className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="font-medium text-[#f2e8d5]">{item.title}</div>
                      <div className="text-[11px] text-[#8d816d]">
                        {item.artistName} • {item.albumName}
                      </div>
                    </div>
                  </div>
                  {alreadySelected ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <span className="text-[11px] font-medium text-[#d8b162]">Selecionar</span>
                  )}
                </button>
                {item.catalogUrl && (
                  <a
                    href={item.catalogUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Abrir ${item.title} no catálogo musical`}
                    title="Abrir no catálogo musical"
                    className="px-3 py-2 text-[#a99b84] hover:text-[#e6c073]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {tracks.map((track, index) => (
          <div
            key={`${track.provider}:${track.externalId}`}
            className="flex items-center justify-between rounded-lg border border-[#342e25] bg-[#161411] px-3 py-2"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c89d4a]/15 text-xs font-semibold text-[#e6c073]">
                {index + 1}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 truncate text-sm font-medium text-[#f2e8d5]">
                  <Music2 className="h-3.5 w-3.5 shrink-0 text-[#c89d4a]" />
                  <span className="truncate">{track.title}</span>
                </div>
                <div className="truncate text-[11px] text-[#8e826e]">
                  {track.artistName} • {track.albumName}
                </div>
                {track.catalogUrl && (
                  <a href={track.catalogUrl} target="_blank" rel="noreferrer" className="text-[11px] text-[#d8b162] hover:underline">
                    Abrir catálogo
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => removeTrack(track.provider, track.externalId)}
              className="rounded p-1 text-[#8e826e] hover:bg-[#2a251e] hover:text-rose-400"
              title="Remover música"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </GrimoireCard>
  );
}
