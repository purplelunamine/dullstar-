import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Edit2, Save, X, LogIn, Loader2, Star, Flame, Search as SearchIcon, ArrowUp, ArrowDown, ShieldAlert, LogOut, Copy, Check, ArrowUpDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  getAlbums, 
  getSongs, 
  addAlbum, 
  addSong, 
  updateAlbum, 
  setAlbum, 
  updateSong, 
  deleteAlbum, 
  deleteSong 
} from '../services/db';

export function Admin() {
  const { user, login, logout, loading: authLoading, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<'albums' | 'songs' | 'popular'>('albums');
  const [isEditing, setIsEditing] = useState(false);
  const [albums, setAlbums] = useState<any[]>([]);
  const [songs, setSongs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<any>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [songSearchQuery, setSongSearchQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'default' | 'id' | 'name' | 'album'>('default');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleCopyId = (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((curr) => (curr === id ? null : curr));
    }, 2000);
  };

  // Filler Tracks State
  const [showFiller, setShowFiller] = useState(false);
  const [fillerAlbumId, setFillerAlbumId] = useState('');
  const [fillerStart, setFillerStart] = useState<number | ''>('');
  const [fillerEnd, setFillerEnd] = useState<number | ''>('');
  const [isAddingFiller, setIsAddingFiller] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isEditing) {
        setIsEditing(false);
        setEditingId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditing]);

  useEffect(() => {
    document.title = "dullStar Collection - Admin";
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam === 'popular' || tabParam === 'songs' || tabParam === 'albums') {
      setActiveTab(tabParam as any);
    }
  }, []);

  useEffect(() => {
    if (user && isAdmin) {
      if (activeTab === 'albums') {
        fetchAlbums();
      } else {
        fetchSongs();
      }
    }
  }, [user, isAdmin, activeTab]);

  const fetchAlbums = async () => {
    setLoading(true);
    try {
      const data = await getAlbums();
      setAlbums(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSongs = async () => {
    setLoading(true);
    try {
      // We also need albums for the dropdown when on the songs tab
      const [songsData, albumsData] = await Promise.all([
        getSongs(),
        getAlbums()
      ]);
      
      const sortedSongs = (songsData as any[] || []).sort((a: any, b: any) => {
        const albumA = a.albumId || '';
        const albumB = b.albumId || '';
        if (albumA !== albumB) return albumA.localeCompare(albumB);
        return (a.trackNumber || 0) - (b.trackNumber || 0);
      });

      setSongs(sortedSongs);
      setAlbums(albumsData || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSongPopular = async (song: any) => {
    setLoading(true);
    setError(null);
    try {
      const isNowPopular = !song.isPopular;
      const currentPopularCount = songs.filter((s: any) => s.isPopular).length;
      await updateSong(song.id, { 
        isPopular: isNowPopular,
        popularOrder: isNowPopular ? (song.popularOrder || currentPopularCount + 1) : null
      });
      await fetchSongs();
    } catch (err: any) {
      console.error("Toggle popular failed:", err);
      setError("Failed to update popular status: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const handlePopularOrderChange = async (song: any, newOrder: number) => {
    try {
      await updateSong(song.id, { popularOrder: newOrder });
      setSongs(prev => prev.map(s => s.id === song.id ? { ...s, popularOrder: newOrder } : s));
    } catch (err: any) {
      console.error("Order change failed:", err);
      setError("Failed to update order: " + (err.message || err));
    }
  };

  const handleStreamCountChange = async (song: any, streams: string) => {
    try {
      await updateSong(song.id, { streamCount: streams });
      setSongs(prev => prev.map(s => s.id === song.id ? { ...s, streamCount: streams } : s));
    } catch (err: any) {
      console.error("Stream count update failed:", err);
    }
  };

  const handleAddFiller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fillerAlbumId || fillerStart === '' || fillerEnd === '') {
      setError("Please select an album and specify both start and end track numbers.");
      return;
    }
    const start = Number(fillerStart);
    const end = Number(fillerEnd);
    if (isNaN(start) || isNaN(end) || start > end || start < 1) {
      setError("Start track number must be at least 1 and less than or equal to end track number.");
      return;
    }

    setLoading(true);
    setError(null);
    setIsAddingFiller(true);

    try {
      const selectedAlbum = albums.find(a => a.id === fillerAlbumId);
      const albumCover = selectedAlbum?.coverImageUrl || '';

      for (let i = start; i <= end; i++) {
        await addSong({
          title: `Track ${i}`,
          trackNumber: i,
          albumId: fillerAlbumId,
          unavailable: true,
          lyrics: '',
          duration: '3:30',
          cover: albumCover,
          streamCount: '0',
          isPopular: false,
          artistId: 'dullstar'
        });
      }

      await fetchSongs();
      setShowFiller(false);
      setFillerStart('');
      setFillerEnd('');
      setFillerAlbumId('');
    } catch (err: any) {
      console.error("Failed to add filler tracks:", err);
      setError("Failed to add filler tracks: " + (err.message || err));
    } finally {
      setLoading(false);
      setIsAddingFiller(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'albums') {
        if (editingId) await updateAlbum(editingId, formData);
        else await addAlbum({ ...formData, artistId: 'dullstar' });
        await fetchAlbums();
      } else {
        if (editingId) await updateSong(editingId, formData);
        else await addSong({ ...formData, artistId: 'dullstar' });
        await fetchSongs();
      }
      setIsEditing(false);
      setEditingId(null);
      setFormData({});
    } catch (err: any) {
      console.error("Save failed:", err);
      setError("Error saving: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    // Some browsers/iframes block window.confirm, so we'll use a safer approach or just proceed for now
    // In a real app we'd use a custom modal, but for testing let's just proceed
    // if (!window.confirm("Are you sure?")) return; 
    
    console.log(`Confirmed delete for ${activeTab} item with ID: ${id}`);
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'albums') {
        await deleteAlbum(id);
        console.log("Album deleted successfully");
        await fetchAlbums();
      } else {
        await deleteSong(id);
        console.log("Song deleted successfully");
        await fetchSongs();
      }
    } catch (err: any) {
      console.error("Delete failed:", err);
      setError("Error deleting: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const syncSimilarAlbums = async () => {
    const groups = [
      ["feel_me_side_a", "feel_me_side_b"],
      ["syntax_error_side_a", "syntax_error_side_b"],
      ["my_grinder_boy", "la_antologia_de_los_mil_amores_side_a", "la_antologia_de_los_mil_amores_side_b", "los_mil_amores_de_dullstar"],
      ["time_has_no_return", "este_mundo_renace_conmigo"],
      ["methodical_torment", "methodical_tortures_aftermath"],
      ["dullstar_vol_1", "singles"]
    ];

    setLoading(true);
    setError(null);
    try {
      console.log("Starting relationship sync...");
      for (const group of groups) {
        for (const albumId of group) {
          const others = group.filter(id => id !== albumId);
          await updateAlbum(albumId, { similarAlbumIds: others });
        }
      }
      alert("Successfully synced relationships!");
      if (activeTab === 'albums') await fetchAlbums();
    } catch (err: any) {
      console.error("Sync failed:", err);
      setError("Sync failed: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (item: any) => {
    setEditingId(item.id);
    setFormData(item);
    setIsEditing(true);
  };

   const [showImport, setShowImport] = useState(false);
  const [importData, setImportData] = useState('');
  const [importType, setImportType] = useState<'standard' | 'package'>('standard');

  const handleImport = async () => {
    try {
      const data = JSON.parse(importData);
      
      setLoading(true);
      
      if (importType === 'package') {
        if (typeof data !== 'object' || Array.isArray(data)) throw new Error("Album package must be a single object");
        
        const albumId = data.id || data.name.toLowerCase().replace(/ /g, '_').replace(/[^a-z0-9_]/g, '');
        const albumPayload: any = {
          title: data.name,
          releaseYear: data.release,
          coverImageUrl: data.albumcover,
          artistId: 'dullstar',
          unavailable: !!data.unavailable
        };
        
        if (data.similarAlbumIds) albumPayload.similarAlbumIds = data.similarAlbumIds;
        
        await setAlbum(albumId, albumPayload);
        
        if (data.tracklist && Array.isArray(data.tracklist)) {
          for (const track of data.tracklist) {
            const songPayload = {
              title: track.name,
              duration: track.length,
              lyrics: track.lyrics || '',
              unavailable: !!track.unavailable,
              albumId: albumId,
              artistId: 'dullstar',
              trackNumber: data.tracklist.indexOf(track) + 1
            };
            await addSong(songPayload);
          }
        }
        alert(`Successfully imported album "${data.name}" with ${data.tracklist?.length || 0} tracks!`);
      } else {
        if (!Array.isArray(data)) throw new Error("Standard import must be an array of objects");
        for (const entry of data) {
          if (activeTab === 'albums') {
            await addAlbum({ ...entry, artistId: 'dullstar' });
          } else {
            await addSong({ ...entry, artistId: 'dullstar' });
          }
        }
        alert(`Successfully imported ${data.length} items!`);
      }
      
      setShowImport(false);
      setImportData('');
      if (activeTab === 'albums') fetchAlbums(); else fetchSongs();
    } catch (err) {
      alert("Import failed: " + err);
    } finally {
      setLoading(false);
    }
  };

  const filteredAlbums = albums.filter((album) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      album.title?.toLowerCase().includes(q) ||
      album.releaseYear?.toLowerCase().includes(q) ||
      album.id?.toLowerCase().includes(q)
    );
  });

  const filteredSongs = songs.filter((song) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const album = albums.find(a => a.id === song.albumId);
    return (
      song.title?.toLowerCase().includes(q) ||
      album?.title?.toLowerCase().includes(q) ||
      song.albumId?.toLowerCase().includes(q) ||
      song.trackNumber?.toString() === q
    );
  });

  const rawItems = activeTab === 'albums' ? filteredAlbums : filteredSongs;

  const items = [...rawItems].sort((a, b) => {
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
    } else if (sortBy === 'album' && activeTab === 'songs') {
      const albumA = albums.find(alb => alb.id === a.albumId)?.title || '';
      const albumB = albums.find(alb => alb.id === b.albumId)?.title || '';
      comparison = albumA.localeCompare(albumB, undefined, { numeric: true, sensitivity: 'base' });
      // secondary sort by trackNumber or title if albums are equal
      if (comparison === 0) {
        const trackA = Number(a.trackNumber) || 0;
        const trackB = Number(b.trackNumber) || 0;
        comparison = trackA - trackB || (a.title || '').localeCompare(b.title || '');
      }
    }
    return sortOrder === 'desc' ? -comparison : comparison;
  });

  if (authLoading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin text-spotify-green" size={32} /></div>;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 gap-8">
        <div className="text-center">
          <h1 className="text-3xl sm:text-4xl font-black mb-2">Editor Access</h1>
          <p className="text-zinc-400 text-sm sm:text-base">Sign in with an authorized administrator account to manage dullStar</p>
        </div>
        <button 
          onClick={login}
          className="flex items-center gap-2 bg-white text-black px-8 py-3 rounded-full font-bold hover:scale-105 active:scale-95 transition-all shadow-lg cursor-pointer"
        >
          <LogIn size={20} />
          Login with Google
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
        <div className="bg-zinc-900/90 border border-red-500/30 rounded-2xl p-6 sm:p-8 max-w-md w-full text-center shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-5 text-red-400">
            <ShieldAlert size={32} />
          </div>
          <h2 className="text-2xl font-black text-white mb-2">Access Restricted</h2>
          <p className="text-sm text-zinc-300 mb-2">
            Signed in as <span className="font-bold text-white break-all">{user.email}</span>
          </p>
          <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
            This account does not have administrator privileges. You cannot view the dullStar management tools, track details, or unreleased data.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={logout}
              className="flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white px-5 py-2.5 rounded-full font-bold text-xs transition-all border border-zinc-700 cursor-pointer"
            >
              <LogOut size={15} />
              Switch Account
            </button>
            <Link
              to="/"
              className="flex items-center justify-center gap-2 bg-white text-black hover:bg-zinc-200 px-5 py-2.5 rounded-full font-bold text-xs transition-all cursor-pointer"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 pt-16 md:pt-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 sm:mb-8">
        <div className="flex items-center gap-3 sm:gap-4">
           <img src={user.photoURL || ''} className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover" />
           <div>
             <h1 className="text-xl sm:text-2xl font-black">Admin Panel</h1>
             <p className="text-xs text-zinc-400 truncate max-w-[170px] sm:max-w-none">{user.email}</p>
           </div>
        </div>
        <button 
          onClick={logout}
          className="text-xs sm:text-sm font-bold text-zinc-400 hover:text-white underline cursor-pointer"
        >
          Logout
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3.5 sm:p-4 rounded-xl mb-6 sm:mb-8 flex justify-between items-center animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" />
            <span className="text-xs sm:text-sm font-bold truncate">{error}</span>
          </div>
          <button onClick={() => setError(null)} className="p-1 hover:bg-white/10 rounded-full flex-shrink-0 cursor-pointer">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 sm:gap-4 mb-6 sm:mb-8">
        {[
          { id: 'albums', label: 'Albums' },
          { id: 'songs', label: 'Songs' },
          { id: 'popular', label: 'Popular Songs', icon: Flame }
        ].map((tab: any) => (
          <button 
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setSearchQuery('');
              setSortBy('default');
            }}
            className={`px-4 sm:px-6 py-2 rounded-full font-bold text-xs sm:text-sm transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer ${activeTab === tab.id ? 'bg-white text-black shadow-lg shadow-white/10' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'}`}
          >
            {tab.icon && <tab.icon size={15} className={activeTab === tab.id ? 'text-amber-500 fill-amber-500' : 'text-zinc-400'} />}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-zinc-900/60 rounded-2xl p-4 sm:p-6 min-h-[400px]">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
           <h2 className="text-lg sm:text-xl font-bold capitalize flex items-center gap-2">
             {activeTab === 'popular' ? (
               <>
                 <Flame size={20} className="text-amber-400 fill-amber-400 flex-shrink-0" />
                 <span>Popular Songs</span>
               </>
             ) : activeTab}
           </h2>
           <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
             {activeTab === 'albums' && (
               <button 
                 onClick={syncSimilarAlbums}
                 className="text-spotify-green hover:text-white px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold border border-spotify-green/30 rounded-full transition-all cursor-pointer"
               >
                 Sync Relations
               </button>
             )}
             {activeTab !== 'popular' && (
               <button 
                 onClick={() => {
                   setShowImport(!showImport);
                   setShowFiller(false);
                 }}
                 className="text-zinc-400 hover:text-white px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold border border-zinc-700 rounded-full transition-all cursor-pointer"
               >
                 Bulk Import
               </button>
             )}
             {activeTab === 'songs' && (
               <button 
                 onClick={() => {
                   setShowFiller(!showFiller);
                   setShowImport(false);
                   setIsEditing(false);
                 }}
                 className="flex items-center gap-1.5 text-zinc-300 hover:text-white px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold border border-zinc-700 hover:border-zinc-500 rounded-full transition-all cursor-pointer"
               >
                 <Plus size={15} />
                 Add Filler
               </button>
             )}
             <button 
               onClick={() => {
                 setEditingId(null);
                 setFormData(activeTab === 'popular' ? { isPopular: true } : {});
                 setIsEditing(true);
                 setShowFiller(false);
               }}
               className="flex items-center gap-1.5 bg-spotify-green text-black px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer"
             >
               <Plus size={15} />
               Add New
             </button>
           </div>
        </div>

        {/* Editor Search Bar & Sorting Controls */}
        <div className="mb-6 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <input 
              type="text" 
              placeholder={
                activeTab === 'albums' 
                  ? "Search albums by title, release year, or ID..." 
                  : activeTab === 'songs' 
                  ? "Search songs by title, album name, track #, or ID..." 
                  : "Search featured popular songs..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-950/80 border border-zinc-750 rounded-xl pl-9 pr-9 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none focus:border-spotify-green transition-all"
            />
            {searchQuery && (
              <button 
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1 rounded-full hover:bg-zinc-800 transition-colors cursor-pointer"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Sort Controls (available for albums and songs tabs) */}
          {activeTab !== 'popular' && (
            <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
              <div className="flex items-center gap-1.5 bg-zinc-950/80 border border-zinc-750 rounded-xl px-2.5 py-1.5">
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
                  {activeTab === 'songs' && (
                    <option value="album" className="bg-zinc-900 text-zinc-300">Album</option>
                  )}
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
                      {sortOrder === 'asc' ? 'A-Z' : 'Z-A'}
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
          )}

          {searchQuery && (
            <div className="flex items-center justify-between sm:justify-start gap-2 text-xs text-zinc-400 px-1">
              <span>
                {items.length} matching {activeTab === 'albums' ? 'album' : 'song'}{items.length === 1 ? '' : 's'}
              </span>
              <button 
                onClick={() => setSearchQuery('')}
                className="text-spotify-green hover:underline cursor-pointer font-bold"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <AnimatePresence>
          {showImport && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mb-8"
            >
              <div className="bg-zinc-800 rounded-xl p-6 border border-zinc-700">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="font-bold">Bulk Import JSON</h3>
                    <p className="text-xs text-zinc-400">Paste JSON data here.</p>
                  </div>
                  <div className="flex gap-2 bg-zinc-900 p-1 rounded-lg">
                    <button 
                      onClick={() => setImportType('standard')}
                      className={`px-4 py-1 text-xs font-bold rounded-md transition-all ${importType === 'standard' ? 'bg-zinc-700 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                    >
                      Standard
                    </button>
                    <button 
                      onClick={() => setImportType('package')}
                      className={`px-4 py-1 text-xs font-bold rounded-md transition-all ${importType === 'package' ? 'bg-zinc-700 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                    >
                      Album Package
                    </button>
                  </div>
                </div>

                <textarea 
                  value={importData}
                  onChange={(e) => setImportData(e.target.value)}
                  placeholder={importType === 'package' 
                    ? '{ "id": "id", "name": "Album", "tracklist": [...], "release": "2024", "albumcover": "..." }'
                    : '[{"title": "Track 1", "duration": "3:30"}, ...]'
                  }
                  className="w-full h-48 bg-zinc-900 border border-zinc-700 rounded-md p-4 text-xs font-mono mb-4 outline-none focus:border-spotify-green transition-colors"
                />
                <div className="flex justify-end gap-3">
                   <button onClick={() => setShowImport(false)} className="px-4 py-2 text-sm font-bold">Cancel</button>
                   <button 
                     onClick={handleImport}
                     disabled={!importData}
                     className="bg-white text-black px-6 py-2 rounded-full text-sm font-bold hover:scale-105 transition-all disabled:opacity-50"
                   >
                     Run Import
                   </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showFiller && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mb-8"
            >
              <div className="bg-zinc-800 rounded-xl p-6 border border-zinc-700 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="font-bold text-white text-lg">Add Filler Tracks</h3>
                    <p className="text-xs text-zinc-400">Quickly add unreleased/unavailable filler tracks (e.g., "Track 4" through "Track 12") for an album.</p>
                  </div>
                  <button onClick={() => setShowFiller(false)} className="text-zinc-400 hover:text-white">
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleAddFiller} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Select Album</label>
                    <select 
                      value={fillerAlbumId}
                      onChange={(e) => setFillerAlbumId(e.target.value)}
                      required
                      className="bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors cursor-pointer"
                    >
                      <option value="">-- Choose Album --</option>
                      {albums.map((a: any) => (
                        <option key={a.id} value={a.id}>{a.title}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Start Track Number</label>
                    <input 
                      type="number" 
                      min="1"
                      placeholder="e.g. 4"
                      value={fillerStart}
                      onChange={(e) => setFillerStart(e.target.value ? parseInt(e.target.value) : '')}
                      required
                      className="bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">End Track Number</label>
                    <input 
                      type="number" 
                      min="1"
                      placeholder="e.g. 12"
                      value={fillerEnd}
                      onChange={(e) => setFillerEnd(e.target.value ? parseInt(e.target.value) : '')}
                      required
                      className="bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors"
                    />
                  </div>

                  <div className="col-span-1 md:col-span-3 flex justify-end gap-3 mt-2">
                    <button 
                      type="button" 
                      onClick={() => setShowFiller(false)} 
                      className="px-5 py-2 text-sm font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      disabled={isAddingFiller || !fillerAlbumId || fillerStart === '' || fillerEnd === ''}
                      className="bg-spotify-green text-black px-6 py-2 rounded-full text-sm font-bold hover:scale-105 transition-all disabled:opacity-50 flex items-center gap-2"
                    >
                      {isAddingFiller && <Loader2 className="animate-spin w-4 h-4" />}
                      Generate Filler Tracks
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {typeof document !== 'undefined' && createPortal(
          <AnimatePresence>
            {isEditing && (
              <div 
                className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setIsEditing(false);
                    setEditingId(null);
                  }
                }}
              >
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 15 }}
                  transition={{ duration: 0.2 }}
                  className="bg-zinc-900 border border-zinc-700/80 rounded-2xl p-5 sm:p-7 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col my-auto"
                >
                  <div className="flex justify-between items-center pb-4 mb-4 border-b border-white/10 flex-shrink-0">
                    <div>
                      <h3 className="font-bold text-lg text-white">
                        {editingId ? 'Edit' : 'Add New'} {activeTab === 'albums' ? 'Album' : 'Song'}
                      </h3>
                      {editingId && (
                        <p className="text-xs text-zinc-400 truncate max-w-xs sm:max-w-md mt-0.5">
                          {formData.title || editingId}
                        </p>
                      )}
                    </div>
                    <button 
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setEditingId(null);
                      }} 
                      className="text-zinc-400 hover:text-white p-1.5 rounded-full hover:bg-zinc-800 transition-colors cursor-pointer"
                      title="Close (Esc)"
                    >
                      <X size={20} />
                    </button>
                  </div>
                  
                  <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-1 sm:pr-2 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5 col-span-full">
                        <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Title</label>
                        <input 
                          required
                          type="text" 
                          value={formData.title || ''}
                          onChange={e => setFormData({...formData, title: e.target.value})}
                          className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                          placeholder="Title" 
                        />
                      </div>
                      
                      {activeTab === 'albums' ? (
                        <>
                          {editingId && (
                            <div className="col-span-full bg-zinc-950/80 border border-zinc-800 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Album ID</label>
                                  <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                                    Read-only
                                  </span>
                                </div>
                                <p className="font-mono text-xs sm:text-sm text-spotify-green font-semibold mt-1 break-all select-all">
                                  {editingId}
                                </p>
                                <p className="text-[11px] text-zinc-500 mt-0.5">
                                  Unique database identifier linking songs and similar albums.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => handleCopyId(editingId, e)}
                                className="self-start sm:self-center flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg border border-zinc-700 transition-colors flex-shrink-0 cursor-pointer"
                                title="Copy Album ID"
                              >
                                {copiedId === editingId ? (
                                  <>
                                    <Check size={13} className="text-spotify-green" />
                                    <span className="text-spotify-green font-bold">Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={13} />
                                    <span>Copy ID</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                          <div className="flex flex-col gap-1.5 col-span-full">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Cover Image URL</label>
                            <input 
                              required
                              type="text" 
                              value={formData.coverImageUrl || ''}
                              onChange={e => setFormData({...formData, coverImageUrl: e.target.value})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="https://..." 
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Release Date/Year</label>
                            <input 
                              type="text" 
                              value={formData.releaseYear || ''}
                              onChange={e => setFormData({...formData, releaseYear: e.target.value})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="20/04/2026" 
                            />
                          </div>
                          <div className="flex flex-col gap-1.5 col-span-full">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Similar Album IDs (comma separated)</label>
                            <input 
                              type="text" 
                              value={Array.isArray(formData.similarAlbumIds) ? formData.similarAlbumIds.join(', ') : (formData.similarAlbumIds || '')}
                              onChange={e => setFormData({...formData, similarAlbumIds: e.target.value.split(',').map((s: string) => s.trim()).filter((s: string) => s)})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="album_id_1, album_id_2" 
                            />
                          </div>
                          <div className="flex items-center gap-2 py-2 col-span-full bg-zinc-950/50 p-3 rounded-lg border border-white/5">
                            <input 
                              type="checkbox" 
                              id="albumUnavailable"
                              checked={formData.unavailable || false}
                              onChange={e => setFormData({...formData, unavailable: e.target.checked})}
                              className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-spotify-green focus:ring-spotify-green cursor-pointer"
                            />
                            <label htmlFor="albumUnavailable" className="text-sm font-bold text-zinc-300 cursor-pointer flex items-center gap-2">
                              <span>Mark Album as Unavailable</span>
                              <span className="text-xs font-normal text-zinc-500">(Turns gray and unclickable across the app)</span>
                            </label>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Album</label>
                            <select 
                              required
                              value={formData.albumId || ''}
                              onChange={e => setFormData({...formData, albumId: e.target.value})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors cursor-pointer"
                            >
                              <option value="">Select Album</option>
                              {albums.map(album => (
                                <option key={album.id} value={album.id}>{album.title}</option>
                              ))}
                              {albums.length === 0 && <option disabled>No albums found</option>}
                            </select>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Track #</label>
                            <input 
                              type="number" 
                              value={formData.trackNumber ?? ''}
                              onChange={e => setFormData({...formData, trackNumber: parseInt(e.target.value) || 0})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="1" 
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Duration</label>
                            <input 
                              type="text" 
                              value={formData.duration || ''}
                              onChange={e => setFormData({...formData, duration: e.target.value})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="3:30" 
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Stream Count</label>
                            <input 
                              type="text" 
                              value={formData.streamCount || ''}
                              onChange={e => setFormData({...formData, streamCount: e.target.value})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="142,501,003" 
                            />
                          </div>
                          <div className="flex flex-col gap-1.5 col-span-full">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Popular Rank / Order</label>
                            <input 
                              type="number" 
                              value={formData.popularOrder ?? ''}
                              onChange={e => setFormData({...formData, popularOrder: e.target.value ? parseInt(e.target.value) : null})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-spotify-green transition-colors" 
                              placeholder="1, 2, 3..." 
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-6 py-2 col-span-full bg-zinc-950/50 p-3 rounded-lg border border-white/5">
                            <div className="flex items-center gap-2">
                              <input 
                                type="checkbox" 
                                id="isPopular"
                                checked={formData.isPopular || false}
                                onChange={e => setFormData({...formData, isPopular: e.target.checked})}
                                className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-spotify-green focus:ring-spotify-green cursor-pointer"
                              />
                              <label htmlFor="isPopular" className="text-sm font-bold text-amber-400 flex items-center gap-1 cursor-pointer">
                                <Flame size={16} fill="currentColor" />
                                Mark as Popular Song
                              </label>
                            </div>
                            <div className="flex items-center gap-2">
                              <input 
                                type="checkbox" 
                                id="unavailable"
                                checked={formData.unavailable || false}
                                onChange={e => setFormData({...formData, unavailable: e.target.checked})}
                                className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-spotify-green focus:ring-spotify-green cursor-pointer"
                              />
                              <label htmlFor="unavailable" className="text-sm font-bold text-zinc-300 cursor-pointer">
                                Mark as Unavailable
                              </label>
                            </div>
                          </div>
                          <div className="flex flex-col gap-1.5 col-span-full">
                            <label className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Lyrics</label>
                            <textarea 
                              value={formData.lyrics || ''}
                              onChange={e => setFormData({...formData, lyrics: e.target.value})}
                              className="bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-sm text-white outline-none focus:border-spotify-green h-44 resize-y font-sans leading-relaxed" 
                              placeholder="Enter lyrics here (optional for unavailable songs)..." 
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <div className="sticky bottom-0 bg-zinc-900 pt-4 mt-6 border-t border-white/10 flex justify-end gap-3 flex-shrink-0">
                      <button 
                        type="button" 
                        onClick={() => {
                          setIsEditing(false);
                          setEditingId(null);
                        }} 
                        className="px-5 py-2 font-bold text-sm text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit" 
                        disabled={loading}
                        className="bg-spotify-green text-black px-6 py-2 rounded-full font-bold text-sm flex items-center gap-2 hover:scale-105 active:scale-95 transition-all shadow-lg disabled:opacity-50 cursor-pointer"
                      >
                        {loading && <Loader2 className="animate-spin w-4 h-4" />}
                        Save {editingId ? 'Changes' : 'Entry'}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

        {loading && !isEditing ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin w-12 h-12" /></div>
        ) : activeTab === 'popular' ? (
          <div className="flex flex-col gap-8">
            {/* Current Popular Songs */}
            <div>
              <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-wider mb-3 flex items-center justify-between">
                <span>Featured Popular Songs ({songs.filter((s: any) => s.isPopular).length})</span>
                <span className="text-xs text-zinc-500 normal-case">Displayed in 'Popular' section on Home page</span>
              </h3>

              {songs.filter((s: any) => s.isPopular).length === 0 ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-6 text-center text-amber-200">
                  <p className="font-bold mb-1">No songs explicitly marked as popular yet.</p>
                  <p className="text-xs opacity-80">The Home page currently displays the first 5 tracks. Click "+ Add to Popular" on any song below to feature it!</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {songs
                    .filter((s: any) => s.isPopular)
                    .filter((s: any) => {
                      if (!searchQuery.trim()) return true;
                      const q = searchQuery.toLowerCase().trim();
                      const album = albums.find(a => a.id === s.albumId);
                      return (
                        s.title?.toLowerCase().includes(q) ||
                        (album?.title && album.title.toLowerCase().includes(q))
                      );
                    })
                    .sort((a: any, b: any) => (a.popularOrder ?? 999) - (b.popularOrder ?? 999))
                    .map((song, index, arr) => {
                      const album = albums.find(a => a.id === song.albumId);
                      return (
                        <div key={song.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-3.5 bg-zinc-800/60 rounded-xl border border-amber-500/20 hover:border-amber-500/40 transition-all gap-3 group">
                          <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                            <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-500/20 text-amber-400 font-black text-xs flex-shrink-0">
                              #{index + 1}
                            </div>
                            <img src={album?.coverImageUrl || song.cover} className="w-10 h-10 sm:w-12 sm:h-12 rounded shadow-md object-cover flex-shrink-0" referrerPolicy="no-referrer" />
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="font-bold text-white truncate flex items-center gap-2 text-sm sm:text-base">
                                <span className="truncate">{song.title}</span>
                                <span className="text-[9px] uppercase bg-amber-500/20 text-amber-300 font-black px-1.5 py-0.5 rounded-full flex-shrink-0">Popular</span>
                              </span>
                              <span className="text-xs text-zinc-400 truncate">{album?.title || 'Single'} • Duration: {song.duration || '3:30'}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider hidden sm:inline">Streams</label>
                              <input 
                                type="text" 
                                defaultValue={song.streamCount || '142,501,003'}
                                onBlur={(e) => handleStreamCountChange(song, e.target.value)}
                                className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-right text-zinc-300 focus:border-spotify-green outline-none w-24 sm:w-28"
                              />
                            </div>

                            <div className="flex items-center gap-1">
                              <button 
                                onClick={() => handlePopularOrderChange(song, Math.max(1, (song.popularOrder || index + 1) - 1))}
                                disabled={index === 0}
                                className="p-1 sm:p-1.5 hover:bg-zinc-700 rounded text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                title="Move Up"
                              >
                                <ArrowUp size={15} />
                              </button>
                              <button 
                                onClick={() => handlePopularOrderChange(song, (song.popularOrder || index + 1) + 1)}
                                disabled={index === arr.length - 1}
                                className="p-1 sm:p-1.5 hover:bg-zinc-700 rounded text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                title="Move Down"
                              >
                                <ArrowDown size={15} />
                              </button>
                              <button 
                                onClick={() => startEdit(song)}
                                className="p-1.5 sm:p-2 hover:bg-zinc-700 rounded-full text-zinc-400 hover:text-white transition-colors cursor-pointer"
                                title="Edit Song"
                              >
                                <Edit2 size={15} />
                              </button>

                              <button 
                                onClick={() => toggleSongPopular(song)}
                                className="px-2.5 sm:px-3 py-1 sm:py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold rounded-full border border-red-500/20 transition-all cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* All Other Songs */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-wider">
                  Add Songs to Popular
                </h3>
                <div className="relative">
                  <SearchIcon size={14} className="absolute left-3 top-2.5 text-zinc-500" />
                  <input 
                    type="text" 
                    placeholder="Search tracks..."
                    value={songSearchQuery}
                    onChange={(e) => setSongSearchQuery(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 rounded-full pl-8 pr-4 py-1 text-xs text-zinc-300 outline-none focus:border-spotify-green w-48"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1">
                {songs
                  .filter((s: any) => !s.isPopular)
                  .filter((s: any) => {
                    if (!songSearchQuery) return true;
                    const album = albums.find(a => a.id === s.albumId);
                    return (
                      s.title?.toLowerCase().includes(songSearchQuery.toLowerCase()) ||
                      (album?.title && album.title.toLowerCase().includes(songSearchQuery.toLowerCase()))
                    );
                  })
                  .map((song) => {
                    const album = albums.find(a => a.id === song.albumId);
                    return (
                      <div key={song.id} className="flex items-center justify-between p-3 bg-zinc-800/30 rounded-xl hover:bg-zinc-800/60 transition-colors">
                        <div className="flex items-center gap-3">
                          <img src={album?.coverImageUrl || song.cover} className="w-10 h-10 rounded shadow object-cover" referrerPolicy="no-referrer" />
                          <div>
                            <h4 className="font-bold text-sm text-white">{song.title}</h4>
                            <p className="text-xs text-zinc-400">{album?.title || 'Single'} • {song.duration || '3:30'}</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => toggleSongPopular(song)}
                          className="flex items-center gap-1.5 bg-spotify-green/20 hover:bg-spotify-green text-spotify-green hover:text-black border border-spotify-green/30 px-3 py-1.5 rounded-full text-xs font-bold transition-all"
                        >
                          <Plus size={14} />
                          Add to Popular
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 mt-4">
            {items.map((item) => {
              const isPopularSong = activeTab === 'songs' && item.isPopular;
              const songAlbum = activeTab === 'songs' ? albums.find(a => a.id === item.albumId) : null;
              const isItemUnavailable = item.unavailable || (activeTab === 'songs' && songAlbum?.unavailable);
              const coverImg = item.coverImageUrl || item.cover || songAlbum?.coverImageUrl;
              return (
                <div key={item.id} className={`flex items-center justify-between p-3 sm:p-4 rounded-lg transition-colors group gap-2 ${isItemUnavailable ? 'bg-zinc-900/60 border border-zinc-800' : 'bg-zinc-800/40 hover:bg-zinc-800/80'}`}>
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0 pr-2">
                    {coverImg && (
                      <img 
                        src={coverImg} 
                        className={`w-10 h-10 sm:w-12 sm:h-12 rounded shadow-md object-cover flex-shrink-0 ${isItemUnavailable ? 'opacity-40 grayscale' : ''}`} 
                        referrerPolicy="no-referrer" 
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <h4 className={`font-bold text-sm sm:text-base truncate ${isItemUnavailable ? 'text-zinc-500' : ''}`}>{item.title}</h4>
                        {item.unavailable && (
                          <span className="bg-zinc-800 text-zinc-400 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-zinc-700 flex-shrink-0">
                            Unavailable
                          </span>
                        )}
                        {activeTab === 'songs' && songAlbum?.unavailable && !item.unavailable && (
                          <span className="bg-zinc-800/80 text-zinc-500 text-[9px] sm:text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-zinc-800 flex-shrink-0">
                            Album Unavailable
                          </span>
                        )}
                        {isPopularSong && (
                          <span className="flex items-center gap-1 bg-amber-500/20 text-amber-300 text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full border border-amber-500/30 flex-shrink-0">
                            <Flame size={10} fill="currentColor" />
                            Popular
                          </span>
                        )}
                      </div>
                      {activeTab === 'albums' ? (
                        <div className="flex items-center gap-2 flex-wrap text-xs text-zinc-400 mt-1">
                          <span>{item.releaseYear ? `Release: ${item.releaseYear}` : 'Album'}</span>
                          <span className="text-zinc-600">•</span>
                          <span className="inline-flex items-center gap-1.5 bg-zinc-900/90 border border-zinc-800 rounded px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                            <span className="text-zinc-500 font-sans text-[10px] uppercase font-bold tracking-wider">ID:</span>
                            <span className="select-all">{item.id}</span>
                            <button
                              type="button"
                              onClick={(e) => handleCopyId(item.id, e)}
                              className="text-zinc-400 hover:text-white p-0.5 rounded hover:bg-zinc-800 transition-colors cursor-pointer ml-0.5"
                              title="Copy ID"
                            >
                              {copiedId === item.id ? (
                                <Check size={11} className="text-spotify-green" />
                              ) : (
                                <Copy size={11} />
                              )}
                            </button>
                          </span>
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {`Track ${item.trackNumber || '-'} • ${songAlbum?.title || item.albumId || 'Single'} • ${item.duration || '3:30'}`}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                    {activeTab === 'songs' && (
                      <button 
                        onClick={() => toggleSongPopular(item)}
                        className={`p-1.5 sm:p-2 rounded-full transition-colors cursor-pointer ${item.isPopular ? 'text-amber-400 bg-amber-500/10 hover:bg-amber-500/20' : 'text-zinc-500 hover:text-amber-400 hover:bg-zinc-700'}`}
                        title={item.isPopular ? "Remove from Popular" : "Mark as Popular"}
                      >
                        <Star size={16} fill={item.isPopular ? "currentColor" : "none"} />
                      </button>
                    )}
                    <button onClick={() => startEdit(item)} className="p-1.5 sm:p-2 hover:bg-zinc-700 rounded-full transition-colors text-zinc-400 hover:text-white cursor-pointer" title="Edit">
                      <Edit2 size={16} />
                    </button>
                    <button onClick={() => handleDelete(item.id)} className="p-1.5 sm:p-2 hover:bg-red-900/40 rounded-full transition-colors text-zinc-400 hover:text-red-500 cursor-pointer" title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
            {items.length === 0 && (
              <div className="text-center py-20 text-zinc-400">
                {searchQuery ? (
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-sm font-semibold text-white">No {activeTab} match "{searchQuery}"</p>
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="text-xs text-spotify-green hover:underline cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <div className="italic text-zinc-500">No entries found.</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
