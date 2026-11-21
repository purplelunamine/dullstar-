import React, { useState, useEffect } from 'react';
import { Play, Loader2, ArrowLeft, ArrowUpDown, ArrowUp, ArrowDown, Search as SearchIcon, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getAlbums } from '../services/db';

export function Discography() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [albums, setAlbums] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'id' | 'year'>('default');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    document.title = "dullStar Collection - Discography";
  }, []);

  useEffect(() => {
    async function fetchAlbumsData() {
      try {
        const albumsData = await getAlbums();
        setAlbums(albumsData || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchAlbumsData();
  }, []);

  // Filter albums by search query
  const filteredAlbums = albums.filter((album) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      album.title?.toLowerCase().includes(q) ||
      album.releaseYear?.toString().toLowerCase().includes(q) ||
      album.id?.toLowerCase().includes(q)
    );
  });

  // Sort albums according to selected sort option and direction
  const sortedAlbums = [...filteredAlbums].sort((a, b) => {
    if (sortBy === 'default') return 0;
    let comparison = 0;
    if (sortBy === 'id') {
      const idA = (a.id || '').toString().toLowerCase();
      const idB = (b.id || '').toString().toLowerCase();
      comparison = idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
    } else if (sortBy === 'name') {
      const nameA = (a.title || '').toString().toLowerCase();
      const nameB = (b.title || '').toString().toLowerCase();
      comparison = nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
    } else if (sortBy === 'year') {
      const yearA = parseInt(a.releaseYear, 10) || 0;
      const yearB = parseInt(b.releaseYear, 10) || 0;
      comparison = yearA - yearB || (a.title || '').localeCompare(b.title || '');
    }
    return sortOrder === 'desc' ? -comparison : comparison;
  });

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-20 gap-4">
      <Loader2 className="animate-spin text-spotify-green" size={48} />
      <span className="text-zinc-400 font-bold animate-pulse">Scanning the archives...</span>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 md:p-8 pt-16 md:pt-8 min-h-full">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div className="flex items-center gap-3 sm:gap-4">
          <button 
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-2 hover:bg-white/10 active:bg-white/20 rounded-full transition-colors group cursor-pointer"
          >
            <ArrowLeft size={20} className="sm:w-6 sm:h-6 group-hover:-translate-x-1 transition-transform" />
          </button>
          <div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">Discography</h1>
            <p className="text-xs sm:text-sm text-zinc-400 font-medium">
              {albums.length} {albums.length === 1 ? 'release' : 'releases'} in the dullStar archive
            </p>
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Quick Search / Filter */}
          <div className="relative flex-1 sm:w-52 md:w-60">
            <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <input 
              type="text" 
              placeholder="Filter by title, year, or ID..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900/80 border border-white/10 rounded-xl pl-8.5 pr-8 py-1.5 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify-green transition-all"
            />
            {searchQuery && (
              <button 
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-0.5 rounded-full hover:bg-zinc-800 transition-colors cursor-pointer"
                title="Clear filter"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Sort Dropdown & Toggle */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-white/10 rounded-xl px-2.5 py-1.5 shadow-sm">
              <span className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1">
                <ArrowUpDown size={13} className="text-zinc-400" />
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-white text-xs font-medium outline-none cursor-pointer pr-1"
              >
                <option value="default" className="bg-zinc-900 text-zinc-300">Default</option>
                <option value="name" className="bg-zinc-900 text-zinc-300">Name (Title)</option>
                <option value="id" className="bg-zinc-900 text-zinc-300">ID</option>
                <option value="year" className="bg-zinc-900 text-zinc-300">Release Year</option>
              </select>

              {sortBy !== 'default' && (
                <button
                  type="button"
                  onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                  className="ml-1 p-1 rounded-md hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer flex items-center gap-0.5"
                  title={`Sort direction: ${sortOrder === 'asc' ? 'Ascending (click for Descending)' : 'Descending (click for Ascending)'}`}
                >
                  {sortOrder === 'asc' ? <ArrowUp size={13} className="text-spotify-green" /> : <ArrowDown size={13} className="text-spotify-green" />}
                  <span className="text-[10px] uppercase font-bold text-spotify-green">
                    {sortBy === 'year' 
                      ? (sortOrder === 'asc' ? 'Oldest' : 'Newest')
                      : (sortOrder === 'asc' ? 'A-Z' : 'Z-A')
                    }
                  </span>
                </button>
              )}
            </div>

            {sortBy !== 'default' && (
              <button
                type="button"
                onClick={() => {
                  setSortBy('default');
                  setSortOrder('asc');
                }}
                className="text-xs text-zinc-400 hover:text-white hover:underline cursor-pointer px-1 py-1"
                title="Reset sort to default"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Album Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 min-w-0 max-w-full">
        {sortedAlbums.map((album) => {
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
                <h3 title={album.title} className={`font-bold line-clamp-2 max-w-full block mb-0.5 sm:mb-1 text-sm sm:text-base leading-snug transition-colors ${isUnavailable ? 'text-zinc-500' : 'text-white group-hover:text-spotify-green'}`}>{album.title}</h3>
                <p className="text-xs sm:text-sm text-zinc-400 font-medium truncate max-w-full block">
                  {album.releaseYear} • Album {isUnavailable && '• Unavailable'}
                </p>
                {sortBy === 'id' && (
                  <span className="text-[10px] text-zinc-500 font-mono block truncate mt-0.5" title={`ID: ${album.id}`}>
                    ID: {album.id}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {sortedAlbums.length === 0 && (
          <div className="col-span-full py-20 text-center flex flex-col items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 bg-zinc-800 rounded-full flex items-center justify-center text-zinc-500">
              <Play size={28} />
            </div>
            <p className="text-zinc-500 italic font-bold text-sm sm:text-base">
              {searchQuery ? `No albums found matching "${searchQuery}".` : 'No records found in the library.'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-xs text-spotify-green hover:underline font-semibold cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

