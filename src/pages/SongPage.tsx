import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Disc3, Home, Loader2 } from 'lucide-react';
import { useLyrics, Song } from '../contexts/LyricsContext';
import { getAlbumById, getArtist, getSongById } from '../services/db';

type SongLocationState = {
  fromApp?: boolean;
  preloadedSong?: Song;
} | null;

const FALLBACK_COVER = 'https://iili.io/oILTJVe.md.png';

export function SongPage() {
  const { songId } = useParams<{ songId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { currentSong, setCurrentSong, setIsOpen } = useLyrics();

  const state = location.state as SongLocationState;
  const preloaded = state?.preloadedSong && state.preloadedSong.id === songId
    ? state.preloadedSong
    : null;

  const [loading, setLoading] = useState(!preloaded);
  const [status, setStatus] = useState<'ready' | 'not_found' | 'unavailable' | 'error'>(
    preloaded ? 'ready' : 'not_found'
  );
  const [fallbackAlbumId, setFallbackAlbumId] = useState<string | null>(
    preloaded?.albumId || null
  );

  // Immediately open preloaded song on in-app navigation (zero flash)
  useEffect(() => {
    if (!songId) return;

    let cancelled = false;

    if (preloaded) {
      setCurrentSong(preloaded);
      setIsOpen(true);
      setStatus('ready');
      setFallbackAlbumId(preloaded.albumId || null);
      setLoading(false);
      document.title = `dullStar Collection - ${preloaded.title}`;
      return;
    }

    async function loadSong() {
      setLoading(true);
      try {
        const songData = await getSongById(songId!);
        if (cancelled) return;

        if (!songData) {
          setIsOpen(false);
          setStatus('not_found');
          setFallbackAlbumId(null);
          document.title = 'dullStar Collection - Song Not Found';
          return;
        }

        const albumData = songData.albumId ? await getAlbumById(songData.albumId) : null;
        if (cancelled) return;

        const isUnavailable = Boolean(songData.unavailable || albumData?.unavailable);
        setFallbackAlbumId(albumData && !albumData.unavailable ? albumData.id : null);

        if (isUnavailable) {
          setIsOpen(false);
          setStatus('unavailable');
          document.title = `dullStar Collection - ${songData.title}`;
          return;
        }

        let artistName = 'dullStar';
        if (!albumData?.title) {
          try {
            const artistData = await getArtist('dullstar');
            if (artistData && 'name' in artistData && typeof artistData.name === 'string') {
              artistName = artistData.name;
            }
          } catch {
            // Keep default artist name fallback
          }
        }
        if (cancelled) return;

        const resolvedSong: Song = {
          id: songData.id,
          title: songData.title || 'Untitled Song',
          artist: albumData?.title || artistName,
          album: albumData?.title || 'Unknown Album',
          lyrics: songData.lyrics || '',
          cover: albumData?.coverImageUrl || FALLBACK_COVER,
          albumId: songData.albumId || albumData?.id,
          description: songData.description,
          annotations: Array.isArray(songData.annotations) ? songData.annotations : [],
        };

        setCurrentSong(resolvedSong);
        setIsOpen(true);
        setStatus('ready');
        document.title = `dullStar Collection - ${resolvedSong.title}`;
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load song:', err);
        setIsOpen(false);
        setStatus('error');
        document.title = 'dullStar Collection - Song Error';
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSong();

    return () => {
      cancelled = true;
    };
  }, [songId, preloaded]);

  // Keep tab title synced if the song title updates live in Firestore
  useEffect(() => {
    if (status === 'ready' && currentSong?.id === songId && currentSong?.title) {
      document.title = `dullStar Collection - ${currentSong.title}`;
    }
  }, [status, currentSong?.id, currentSong?.title, songId]);

  // Close the fullscreen lyrics overlay whenever leaving this route (e.g. browser Back)
  useEffect(() => {
    return () => {
      setIsOpen(false);
    };
  }, []);

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 bg-black/95 flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="animate-spin text-spotify-green" size={28} />
        <span className="text-xs font-bold uppercase tracking-widest">Loading lyrics...</span>
      </div>
    );
  }

  if (status === 'ready') {
    // LyricsView renders the fullscreen overlay from Layout.tsx
    return <div className="min-h-full bg-black" />;
  }

  const title =
    status === 'unavailable'
      ? 'This song is unavailable'
      : status === 'error'
        ? 'Could not load song'
        : 'Song not found';

  const description =
    status === 'unavailable'
      ? 'This track is currently unavailable in the collection.'
      : status === 'error'
        ? 'Something went wrong while loading this track. Please try again.'
        : 'The song link you opened may have been removed or mistyped.';

  return (
    <div className="min-h-full flex items-center justify-center p-6 pt-20">
      <div className="w-full max-w-md rounded-2xl bg-zinc-900/70 border border-white/10 p-8 text-center space-y-5 shadow-2xl">
        <div className="w-12 h-12 rounded-full bg-zinc-800 border border-white/10 mx-auto flex items-center justify-center text-zinc-300">
          <AlertCircle size={22} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-black tracking-tight text-white">{title}</h1>
          <p className="text-sm text-zinc-400">{description}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {state?.fromApp && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              Go Back
            </button>
          )}
          {fallbackAlbumId && (
            <button
              type="button"
              onClick={() => navigate(`/album/${fallbackAlbumId}`, { replace: true })}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Disc3 size={14} />
              View Album
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="flex items-center gap-2 px-5 py-2 rounded-full bg-spotify-green hover:bg-spotify-green/90 text-black text-xs font-black transition-colors cursor-pointer"
          >
            <Home size={14} />
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
