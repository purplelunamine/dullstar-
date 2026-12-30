import React, { useState, useEffect } from 'react';
import { Search as SearchIcon, Loader2, Play, Link2, Check } from 'lucide-react';
import { getAlbums, getSongs } from '../services/db';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { copyTextToClipboard, getSongShareUrl } from '../utils/share';

export function Search() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [albums, setAlbums] = useState<any[]>([]);
  const [songs, setSongs] = useState<any[]>([]);
  const [copiedSongId, setCopiedSongId] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "dullStar Collection - Search";
  }, []);

  useEffect(() => {
    async function fetchData() {
      try {
        const [a, s] = await Promise.all([getAlbums(), getSongs()]);
        setAlbums(a || []);
        setSongs(s || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const filteredSongs = songs.filter(s => 
    s.title.toLowerCase().includes(query.toLowerCase())
  );

  const filteredAlbums = albums.filter(a => 
    a.title.toLowerCase().includes(query.toLowerCase())
  );

  const handleSongClick = (song: any) => {
    const album = albums.find(a => a.id === song.albumId);
    if (song.unavailable || album?.unavailable) return;
    navigate(`/song/${song.id}`, {
      state: {
        fromApp: true,
        preloadedSong: {
          id: song.id,
          title: song.title,
          artist: album?.title || 'Album',
          album: album?.title || 'Unknown',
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

  return (
    <div className="p-4 sm:p-6 md:p-8 pt-16 md:pt-8 min-w-0 max-w-full overflow-hidden">
      <div className="max-w-2xl mb-8 sm:mb-12 relative group">
        <SearchIcon className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-white transition-colors" size={20} />
        <input 
          type="text"
          placeholder="What do you want to listen to?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full bg-zinc-900 border border-white/5 rounded-full py-3 sm:py-4 pl-11 sm:pl-14 pr-4 sm:pr-6 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-white/20 transition-all placeholder:text-zinc-500 truncate"
        />
      </div>

      {!query ? (
        <section className="min-w-0 max-w-full">
          <h2 className="text-xl sm:text-2xl font-black mb-4 sm:mb-8 tracking-tight">Browse all</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 min-w-0 max-w-full">
             {/* Browse Categories */}
             {[
               { name: 'Pop', color: 'bg-pink-600' },
               { name: 'Rock', color: 'bg-red-800' },
               { name: 'Electronic', color: 'bg-indigo-900' },
               { name: 'Indie', color: 'bg-teal-700' },
               { name: 'Hip Hop', color: 'bg-orange-700' },
               { name: 'Acoustic', color: 'bg-zinc-800' }
             ].map(genre => (
               <div key={genre.name} className={cn("aspect-square rounded-xl p-3 sm:p-4 font-black text-lg sm:text-2xl relative overflow-hidden cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-transform shadow-lg", genre.color)}>
                  {genre.name}
                  <img src={`https://picsum.photos/seed/${genre.name}/150`} className="absolute -right-3 -bottom-3 sm:-right-4 sm:-bottom-4 w-20 h-20 sm:w-28 sm:h-28 rotate-[25deg] shadow-2xl rounded-sm" referrerPolicy="no-referrer" />
               </div>
             ))}
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-10 sm:gap-16 min-w-0 max-w-full">
          {filteredAlbums.length === 0 && filteredSongs.length === 0 ? (
            <div className="py-16 text-center text-zinc-400">
              <p className="text-xl font-bold text-white mb-2">No results found for "{query}"</p>
              <p className="text-sm text-zinc-500">Please make sure your words are spelled correctly, or try different keywords.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,440px)_1fr] xl:grid-cols-[minmax(360px,480px)_1fr] gap-6 md:gap-10 min-w-0 max-w-full">
              <section className="min-w-0 max-w-full">
                <h2 className="text-xl sm:text-2xl font-black mb-4 sm:mb-6 tracking-tight">Top result</h2>
                {filteredAlbums[0] ? (() => {
                  const topAlbum = filteredAlbums[0];
                  const isUnavailable = !!topAlbum.unavailable;
                  return (
                    <div 
                      onClick={() => {
                        if (!isUnavailable) navigate(`/album/${topAlbum.id}`);
                      }}
                      className={`p-5 sm:p-8 rounded-2xl transition-all duration-300 shadow-2xl border border-white/5 min-w-0 max-w-full overflow-hidden flex flex-col justify-between ${
                        isUnavailable 
                          ? 'bg-zinc-900/30 opacity-30 cursor-default grayscale' 
                          : 'bg-zinc-900 hover:bg-zinc-800 cursor-pointer group active:scale-[0.99]'
                      }`}
                    >
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg shadow-2xl mb-4 sm:mb-6 shadow-black/80 overflow-hidden flex-shrink-0">
                        <img 
                          src={topAlbum.coverImageUrl} 
                          alt={topAlbum.title}
                          className={`w-full h-full object-cover transition-transform ${!isUnavailable ? 'group-hover:scale-105' : ''}`} 
                          referrerPolicy="no-referrer" 
                        />
                      </div>
                      <div className="min-w-0 max-w-full overflow-hidden">
                        <h3 
                          title={topAlbum.title} 
                          className={`text-xl sm:text-2xl md:text-3xl font-black mb-2 sm:mb-3 tracking-tight line-clamp-2 sm:line-clamp-3 break-words max-w-full leading-tight ${isUnavailable ? 'text-zinc-500' : 'text-white group-hover:underline'}`}
                        >
                          {topAlbum.title}
                        </h3>
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap">
                          <span className="text-zinc-400 font-bold text-xs sm:text-sm truncate">
                            Album {isUnavailable && '• Unavailable'}
                          </span>
                          <span className="bg-spotify-dark/60 text-white px-3 py-0.5 sm:px-4 sm:py-1 rounded-full uppercase text-[9px] sm:text-[10px] font-black tracking-widest border border-white/10 flex-shrink-0">
                            Artist
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })() : filteredSongs[0] && (() => {
                  const topSong = filteredSongs[0];
                  const songAlbum = albums.find(a => a.id === topSong.albumId);
                  const isSongUnavailable = topSong.unavailable || songAlbum?.unavailable;
                  return (
                    <div 
                      onClick={() => !isSongUnavailable && handleSongClick(topSong)}
                      className={`p-5 sm:p-8 rounded-2xl transition-all duration-300 shadow-2xl border border-white/5 min-w-0 max-w-full overflow-hidden flex flex-col justify-between ${
                        isSongUnavailable 
                          ? 'bg-zinc-900/30 opacity-30 cursor-default grayscale' 
                          : 'bg-zinc-900 hover:bg-zinc-800 cursor-pointer group active:scale-[0.99]'
                      }`}
                    >
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg shadow-2xl mb-4 sm:mb-6 shadow-black/80 overflow-hidden flex-shrink-0">
                        <img 
                          src={songAlbum?.coverImageUrl || 'https://picsum.photos/seed/song/150'} 
                          alt={topSong.title}
                          className={`w-full h-full object-cover transition-transform ${!isSongUnavailable ? 'group-hover:scale-105' : ''}`} 
                          referrerPolicy="no-referrer" 
                        />
                      </div>
                      <div className="min-w-0 max-w-full overflow-hidden">
                        <h3 
                          title={topSong.title} 
                          className={`text-xl sm:text-2xl md:text-3xl font-black mb-2 sm:mb-3 tracking-tight line-clamp-2 sm:line-clamp-3 break-words max-w-full leading-tight ${isSongUnavailable ? 'text-zinc-500' : 'text-white group-hover:underline'}`}
                        >
                          {topSong.title}
                        </h3>
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap">
                            <span className="text-zinc-400 font-bold text-xs sm:text-sm flex-shrink-0">Song</span>
                            {songAlbum && (
                              <>
                                <span className="text-zinc-600 flex-shrink-0">•</span>
                                <span 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!songAlbum.unavailable) {
                                      navigate(`/album/${songAlbum.id}`);
                                    }
                                  }}
                                  title={songAlbum.title}
                                  className={`text-xs sm:text-sm font-bold truncate max-w-[240px] sm:max-w-[360px] inline-block ${
                                    songAlbum.unavailable 
                                      ? 'text-zinc-500 cursor-default' 
                                      : 'text-zinc-300 hover:text-white hover:underline cursor-pointer'
                                  }`}
                                >
                                  {songAlbum.title}
                                </span>
                              </>
                            )}
                          </div>
                          {!isSongUnavailable && (
                            <button
                              type="button"
                              onClick={(e) => handleCopySongLink(e, topSong.id)}
                              title={copiedSongId === topSong.id ? 'Link copied!' : 'Copy link to song'}
                              aria-label={`Copy link to ${topSong.title}`}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border flex-shrink-0 ${
                                copiedSongId === topSong.id
                                  ? 'text-spotify-green bg-spotify-green/15 border-spotify-green/40'
                                  : 'text-zinc-300 hover:text-white bg-black/40 border-white/10 hover:bg-black/60'
                              }`}
                            >
                              {copiedSongId === topSong.id ? <Check size={13} /> : <Link2 size={13} />}
                              <span className="hidden sm:inline">{copiedSongId === topSong.id ? 'Copied' : 'Copy Link'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </section>

              <section className="min-w-0 max-w-full">
                <h2 className="text-xl sm:text-2xl font-black mb-4 sm:mb-6 tracking-tight">Songs</h2>
                <div className="flex flex-col gap-1 min-w-0 max-w-full">
                  {filteredSongs.map((song) => {
                    const album = albums.find(a => a.id === song.albumId);
                    const isSongUnavailable = song.unavailable || album?.unavailable;
                    return (
                      <div 
                        key={song.id} 
                        onClick={() => !isSongUnavailable && handleSongClick(song)}
                        className={`flex items-center gap-3 sm:gap-4 p-2 sm:p-2.5 rounded-lg transition-colors group min-w-0 max-w-full ${isSongUnavailable ? 'opacity-30 cursor-default' : 'hover:bg-white/10 active:bg-white/10 cursor-pointer'}`}
                      >
                        <div 
                          onClick={(e) => {
                            if (album && !album.unavailable) {
                              e.stopPropagation();
                              navigate(`/album/${album.id}`);
                            }
                          }}
                          title={album ? `Go to album: ${album.title}` : undefined}
                          className={`relative flex-shrink-0 ${album && !album.unavailable ? 'cursor-pointer hover:opacity-80' : ''}`}
                        >
                          <img 
                            src={album?.coverImageUrl || 'https://picsum.photos/seed/song/100'} 
                            alt={album?.title || 'Album cover'}
                            className={`w-10 h-10 sm:w-12 sm:h-12 rounded shadow-md object-cover ${isSongUnavailable ? 'grayscale' : ''}`} 
                            referrerPolicy="no-referrer" 
                          />
                        </div>
                        <div className="flex flex-col flex-1 min-w-0 pr-1 overflow-hidden">
                          <span 
                            title={song.title} 
                            className={`font-bold text-sm sm:text-base transition-colors truncate block max-w-full ${isSongUnavailable ? 'text-zinc-500' : 'text-white group-hover:text-spotify-green'}`}
                          >
                            {song.title}
                          </span>
                          <div className="min-w-0 max-w-full flex items-center">
                            {album ? (
                              <span 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!album.unavailable) {
                                    navigate(`/album/${album.id}`);
                                  }
                                }}
                                title={album.title}
                                className={`text-xs font-medium truncate inline-block max-w-full ${
                                  album.unavailable 
                                    ? 'text-zinc-500 cursor-default' 
                                    : 'text-zinc-400 hover:text-white hover:underline cursor-pointer active:text-zinc-200'
                                }`}
                              >
                                {album.title}
                              </span>
                            ) : (
                              <span className="text-xs text-zinc-400 font-medium truncate block max-w-full">
                                Unknown Album
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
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
                          <span className="text-xs sm:text-sm font-mono text-zinc-400 group-hover:text-white transition-colors min-w-[36px] text-right">{song.duration || '3:30'}</span>
                        </div>
                      </div>
                    );
                  })}
                  {filteredSongs.length === 0 && <p className="text-zinc-500 italic py-10 text-sm text-center">No songs match your search.</p>}
                </div>
              </section>
            </div>
          )}

          {/* Dedicated Albums Search Results Section */}
          {filteredAlbums.length > 0 && (
            <section className="min-w-0 max-w-full">
              <h2 className="text-xl sm:text-2xl font-black mb-4 sm:mb-6 tracking-tight">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 min-w-0 max-w-full">
                {filteredAlbums.map((album) => {
                  const isUnavailable = !!album.unavailable;
                  return (
                    <div 
                      key={album.id}
                      onClick={() => {
                        if (!isUnavailable) navigate(`/album/${album.id}`);
                      }}
                      className={`p-3 sm:p-5 rounded-xl sm:rounded-2xl border border-white/5 flex flex-col h-full min-w-0 max-w-full overflow-hidden transition-all duration-300 ${
                        isUnavailable 
                          ? 'bg-zinc-900/20 opacity-30 cursor-default grayscale' 
                          : 'bg-zinc-900/40 hover:bg-zinc-800/60 group cursor-pointer active:scale-[0.98]'
                      }`}
                    >
                      <div className="relative mb-3 sm:mb-4 aspect-square shadow-2xl overflow-hidden rounded-lg sm:rounded-xl flex-shrink-0">
                        <img 
                          src={album.coverImageUrl} 
                          alt={album.title}
                          className={`w-full h-full object-cover transition-transform duration-700 ${!isUnavailable ? 'group-hover:scale-105' : ''}`} 
                          referrerPolicy="no-referrer" 
                        />
                        {!isUnavailable && (
                          <div className="absolute right-2.5 bottom-2.5 sm:right-4 sm:bottom-4 w-10 h-10 sm:w-12 sm:h-12 bg-spotify-green rounded-full shadow-xl flex items-center justify-center translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-500 scale-90 group-hover:scale-100">
                            <Play size={20} fill="black" className="ml-1 text-black" />
                          </div>
                        )}
                      </div>
                      <div className="mt-auto min-w-0 w-full overflow-hidden">
                        <h3 
                          title={album.title} 
                          className={`font-bold line-clamp-2 max-w-full block mb-0.5 sm:mb-1 text-sm sm:text-base leading-snug transition-colors ${isUnavailable ? 'text-zinc-500' : 'text-white group-hover:text-spotify-green'}`}
                        >
                          {album.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-zinc-400 font-medium truncate max-w-full block">
                          {album.releaseYear} • Album {isUnavailable && '• Unavailable'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
