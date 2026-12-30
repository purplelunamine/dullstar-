import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Play, Heart, MoreHorizontal, Clock, Loader2, Link2, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { copyTextToClipboard, getSongShareUrl } from '../utils/share';

export function AlbumDetail() {
  const { albumId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [album, setAlbum] = useState<any>(null);
  const [songs, setSongs] = useState<any[]>([]);
  const [similarAlbums, setSimilarAlbums] = useState<any[]>([]);
  const [copiedSongId, setCopiedSongId] = useState<string | null>(null);

  useEffect(() => {
    if (album?.title) {
      document.title = `dullStar Collection - ${album.title}`;
    } else {
      document.title = "dullStar Collection - Album";
    }
  }, [album]);

  useEffect(() => {
    if (!albumId) return;
    let unsubSongs: (() => void) | undefined;

    async function fetchData() {
      setLoading(true);
      try {
        const albumRef = doc(db, 'albums', albumId);
        const albumDoc = await getDoc(albumRef);
        
        if (albumDoc.exists()) {
          const albumData = { id: albumId, ...albumDoc.data() } as any;
          setAlbum(albumData);
          
          // Real-time listener for album songs
          const songsQuery = query(
            collection(db, 'songs'), 
            where('albumId', '==', albumId)
          );
          unsubSongs = onSnapshot(songsQuery, (songsSnap) => {
            const tracks = songsSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
            tracks.sort((a: any, b: any) => (a.trackNumber || 0) - (b.trackNumber || 0));
            setSongs(tracks);
          });

          // Fetch similar albums
          if (albumData.similarAlbumIds && albumData.similarAlbumIds.length > 0) {
            const similarQuery = query(
              collection(db, 'albums'),
              where('__name__', 'in', albumData.similarAlbumIds)
            );
            const similarSnap = await getDocs(similarQuery);
            setSimilarAlbums(similarSnap.docs.map(d => ({ id: d.id, ...d.data() })));
          } else {
            setSimilarAlbums([]);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();

    return () => {
      if (unsubSongs) unsubSongs();
    };
  }, [albumId]);

  const handleSongClick = (song: any) => {
    if (song.unavailable || album?.unavailable) return;
    navigate(`/song/${song.id}`, {
      state: {
        fromApp: true,
        preloadedSong: {
          id: song.id,
          title: song.title,
          artist: album?.title || 'Album',
          album: album?.title || 'Unknown Album',
          lyrics: song.lyrics,
          cover: album?.coverImageUrl || '',
          albumId: song.albumId || album?.id,
          description: song.description,
          annotations: song.annotations || []
        }
      }
    });
  };

  const handleCopySongLink = async (e: React.MouseEvent, songId: string) => {
    e.stopPropagation();
    const copied = await copyTextToClipboard(getSongShareUrl(songId));
    if (copied) {
      setCopiedSongId(songId);
      window.setTimeout(() => {
        setCopiedSongId(prev => (prev === songId ? null : prev));
      }, 2000);
    }
  };

  if (loading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin" /></div>;
  if (!album) return <div className="p-20 text-center">Album not found</div>;

  const isAlbumUnavailable = !!album.unavailable;

  return (
    <div className="flex flex-col">
      <div className="min-h-[320px] sm:min-h-[380px] md:min-h-[400px] pt-16 sm:pt-20 md:pt-24 bg-gradient-to-b from-zinc-700/40 via-zinc-900/60 to-spotify-dark flex flex-col md:flex-row items-center md:items-end p-4 sm:p-6 md:p-8 pb-6 sm:pb-8 md:pb-12 gap-5 sm:gap-6 md:gap-8 relative">
        <div className="absolute inset-0 bg-black/20 pointer-events-none" />
        <div className={`w-40 h-40 sm:w-52 sm:h-52 md:w-64 md:h-64 lg:w-72 lg:h-72 shadow-2xl flex-shrink-0 z-10 transition-all duration-700 rounded-lg overflow-hidden border border-white/10 ${isAlbumUnavailable ? 'opacity-40 grayscale' : ''}`}>
          <img src={album.coverImageUrl} alt={album.title} className="w-full h-full object-cover shadow-2xl" referrerPolicy="no-referrer" />
        </div>
        <div className="flex flex-col gap-1.5 sm:gap-2 z-10 text-center md:text-left w-full min-w-0">
          <div className="flex items-center justify-center md:justify-start gap-2">
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.3em] opacity-80 text-zinc-300">Album</span>
            {isAlbumUnavailable && (
              <span className="bg-zinc-800 text-zinc-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-zinc-700">
                Unavailable
              </span>
            )}
          </div>
          <h1 className={`text-2xl sm:text-4xl md:text-6xl lg:text-7xl font-black tracking-tighter drop-shadow-2xl break-words line-clamp-3 md:line-clamp-none ${isAlbumUnavailable ? 'text-zinc-500' : ''}`}>{album.title}</h1>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-xs sm:text-sm font-bold mt-2 sm:mt-4 text-zinc-200">
             <div className="flex items-center gap-1.5 hover:underline cursor-pointer group">
                <div className="w-5 h-5 rounded-full bg-zinc-800 overflow-hidden flex-shrink-0">
                   <img src="https://picsum.photos/seed/dullstar/50" className="w-full h-full object-cover" />
                </div>
                <span className="truncate max-w-[140px] sm:max-w-none">{album?.title || 'Album'}</span>
             </div>
             <span className="text-zinc-500">•</span>
             <span className="text-zinc-300">{album.releaseYear}</span>
             <span className="text-zinc-500">•</span>
             <span className="text-zinc-300">{songs.length} songs</span>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 md:p-8 relative bg-black/10 backdrop-blur-sm flex-1">
        <div className="flex items-center gap-4 sm:gap-8 mb-6 sm:mb-10">
           <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shadow-lg transition-transform ${isAlbumUnavailable ? 'bg-zinc-800 text-zinc-600 opacity-40 cursor-default' : 'bg-spotify-green hover:scale-105 active:scale-95 cursor-pointer group'}`}>
              <Play size={22} fill={isAlbumUnavailable ? '#71717a' : 'black'} className={`ml-1 ${isAlbumUnavailable ? 'text-zinc-500' : 'text-black'}`} />
           </div>
        </div>

        <div className="grid grid-cols-[16px_1fr_auto] md:grid-cols-[16px_1fr_120px_auto] items-center gap-3 sm:gap-4 px-2 sm:px-4 py-2 sm:py-3 border-b border-white/5 text-zinc-400 text-xs font-black uppercase tracking-[0.2em] mb-2 sm:mb-4">
          <span className="text-center">#</span>
          <span>Title</span>
          <span className="hidden md:block">Plays</span>
          <span className="flex justify-end pr-1 min-w-[68px]"><Clock size={16} /></span>
        </div>

        <div className="flex flex-col gap-1">
          {songs.map((song, i) => {
            const isSongUnavailable = song.unavailable || isAlbumUnavailable;
            return (
              <motion.div 
                key={song.id}
                whileHover={!isSongUnavailable ? { backgroundColor: 'rgba(255,255,255,0.08)' } : {}}
                onClick={() => handleSongClick(song)}
                className={`grid grid-cols-[16px_1fr_auto] md:grid-cols-[16px_1fr_120px_auto] items-center gap-3 sm:gap-4 px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg group transition-colors ${isSongUnavailable ? 'opacity-30 cursor-default' : 'cursor-pointer active:bg-white/10'}`}
              >
                <span className="text-zinc-400 text-xs sm:text-sm font-medium w-4 text-center group-hover:text-white transition-colors">{i + 1}</span>
                <div className="flex flex-col min-w-0 pr-1">
                  <span className={`font-bold text-sm sm:text-base transition-colors truncate ${isSongUnavailable ? 'text-zinc-500' : 'text-white group-hover:text-spotify-green'}`}>{song.title}</span>
                  <div className="flex items-center gap-2 text-[11px] sm:text-xs text-zinc-400">
                    <span className="truncate group-hover:text-white transition-colors">{album?.title || 'Album'}</span>
                    <span className="md:hidden text-zinc-500">•</span>
                    <span className="md:hidden font-mono text-zinc-400">{song.streamCount || '142,501'}</span>
                  </div>
                </div>
                <span className="hidden md:block text-sm font-mono text-zinc-400">{song.streamCount || '142,501'}</span>
                <div className="flex items-center justify-end gap-2 sm:gap-3 min-w-[68px]">
                  {!isSongUnavailable && (
                    <button
                      type="button"
                      onClick={(e) => handleCopySongLink(e, song.id)}
                      title={copiedSongId === song.id ? 'Link copied!' : 'Copy link to song'}
                      aria-label={`Copy link to ${song.title}`}
                      className={`p-1.5 rounded-full transition-all cursor-pointer ${
                        copiedSongId === song.id
                          ? 'text-spotify-green bg-spotify-green/10 opacity-100'
                          : 'text-zinc-400 hover:text-white hover:bg-white/10 opacity-70 sm:opacity-0 sm:group-hover:opacity-100'
                      }`}
                    >
                      {copiedSongId === song.id ? <Check size={14} /> : <Link2 size={14} />}
                    </button>
                  )}
                  <span className="text-xs sm:text-sm font-mono text-zinc-400 text-right min-w-[36px]">{song.duration || '3:30'}</span>
                </div>
              </motion.div>
            );
          })}
          {songs.length === 0 && (
            <div className="py-10 text-center text-zinc-500 italic text-sm">This album is empty.</div>
          )}
        </div>

        {/* Similar Albums Section */}
        {similarAlbums.length > 0 && (
          <section className="mt-12 sm:mt-20">
            <h2 className="text-xl sm:text-2xl font-black mb-4 sm:mb-6 tracking-tight">Similarly</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 min-w-0 max-w-full">
              {similarAlbums.map((simAlbum) => {
                const isSimUnavailable = !!simAlbum.unavailable;
                return (
                  <div 
                    key={simAlbum.id}
                    onClick={() => {
                      if (!isSimUnavailable) navigate(`/album/${simAlbum.id}`);
                    }}
                    className={`p-3 sm:p-4 rounded-xl border border-white/5 transition-all duration-300 min-w-0 max-w-full overflow-hidden ${
                      isSimUnavailable 
                        ? 'bg-zinc-900/20 opacity-30 cursor-default grayscale' 
                        : 'bg-zinc-900/40 hover:bg-zinc-800/60 group cursor-pointer active:scale-[0.98]'
                    }`}
                  >
                    <div className="relative mb-3 aspect-square shadow-2xl overflow-hidden rounded-lg flex-shrink-0">
                      <img 
                        src={simAlbum.coverImageUrl} 
                        alt={simAlbum.title}
                        className={`w-full h-full object-cover transition-transform duration-500 ${!isSimUnavailable ? 'group-hover:scale-105' : ''}`} 
                        referrerPolicy="no-referrer" 
                      />
                      {!isSimUnavailable && (
                        <div className="absolute right-2.5 bottom-2.5 sm:right-3 sm:bottom-3 w-10 h-10 sm:w-12 sm:h-12 bg-spotify-green rounded-full shadow-xl flex items-center justify-center translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                          <Play size={20} fill="black" className="ml-1 text-black" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 w-full overflow-hidden">
                      <h3 title={simAlbum.title} className={`font-bold line-clamp-2 max-w-full block mb-0.5 text-sm sm:text-base leading-snug transition-colors ${isSimUnavailable ? 'text-zinc-500' : 'text-white group-hover:text-spotify-green'}`}>{simAlbum.title}</h3>
                      <span className="text-xs sm:text-sm text-zinc-400 font-medium truncate max-w-full block">{simAlbum.releaseYear} • Album {isSimUnavailable && '• Unavailable'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
