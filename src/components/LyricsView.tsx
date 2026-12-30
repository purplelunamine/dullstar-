import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLyrics, SongAnnotation } from '../contexts/LyricsContext';
import { useAuth } from '../contexts/AuthContext';
import { copyTextToClipboard, getSongShareUrl } from '../utils/share';
import { 
  X, 
  BookOpen, 
  Edit3, 
  Trash2, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  Check, 
  Info,
  Layers,
  ArrowRight,
  Link2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type DrawerMode = 'annotation' | 'song_bio' | 'add_annotation' | 'edit_annotation' | 'edit_bio';

export function LyricsView() {
  const { currentSong, isOpen, setIsOpen, updateSongDescription, saveSongAnnotation, deleteSongAnnotation } = useLyrics();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('song_bio');
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Form states
  const [formStartLine, setFormStartLine] = useState(1);
  const [formEndLine, setFormEndLine] = useState(1);
  const [formNote, setFormNote] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (drawerOpen) {
          e.preventDefault();
          e.stopPropagation();
          setDrawerOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  // Keep formDescription in sync with currentSong description
  useEffect(() => {
    if (currentSong?.description !== undefined) {
      setFormDescription(currentSong.description);
    } else {
      setFormDescription('');
    }
  }, [currentSong?.id, currentSong?.description]);

  // Reset drawer & copy state when switching to a different song
  useEffect(() => {
    setDrawerOpen(false);
    setActiveAnnotationId(null);
    setConfirmDeleteId(null);
    setCopiedLink(false);
  }, [currentSong?.id]);

  // Parse lines - skipping empty/whitespace lines in the numbered count
  const { parsedLines, numberedLines, totalNumberedLines } = useMemo(() => {
    if (!currentSong?.lyrics) {
      return { parsedLines: [], numberedLines: [], totalNumberedLines: 0 };
    }
    const rawLines = currentSong.lyrics.split(/\r?\n/);
    let counter = 0;
    const parsed: Array<{
      rawIndex: number;
      text: string;
      isEmpty: boolean;
      lineNumber: number | null;
    }> = [];
    const numbered: Array<{
      lineNumber: number;
      text: string;
      rawIndex: number;
    }> = [];

    rawLines.forEach((lineText, idx) => {
      const isEmpty = lineText.trim().length === 0;
      if (isEmpty) {
        parsed.push({
          rawIndex: idx,
          text: lineText,
          isEmpty: true,
          lineNumber: null,
        });
      } else {
        counter += 1;
        parsed.push({
          rawIndex: idx,
          text: lineText,
          isEmpty: false,
          lineNumber: counter,
        });
        numbered.push({
          lineNumber: counter,
          text: lineText,
          rawIndex: idx,
        });
      }
    });

    return {
      parsedLines: parsed,
      numberedLines: numbered,
      totalNumberedLines: counter,
    };
  }, [currentSong?.lyrics]);

  // Existing annotations sorted by startLine
  const annotations = useMemo(() => {
    const list = [...(currentSong?.annotations || [])];
    return list.sort((a, b) => a.startLine - b.startLine || a.endLine - b.endLine);
  }, [currentSong?.annotations]);

  const activeAnnotation = useMemo(() => {
    return annotations.find(a => a.id === activeAnnotationId) || null;
  }, [annotations, activeAnnotationId]);

  if (!currentSong) return null;

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleCopyLink = async () => {
    const shareUrl = getSongShareUrl(currentSong.id);
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedLink(true);
      showToast('Link copied to clipboard');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      showToast('Could not copy link');
    }
  };

  const handleClose = () => {
    setDrawerOpen(false);
    setIsOpen(false);
    if (location.pathname.startsWith('/song/')) {
      const fromApp = Boolean((location.state as { fromApp?: boolean } | null)?.fromApp);
      if (fromApp) {
        navigate(-1);
      } else if (currentSong.albumId) {
        navigate(`/album/${currentSong.albumId}`, { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    }
  };

  const getLinesSnippet = (start: number, end: number) => {
    if (numberedLines.length === 0) return '';
    const s = Math.max(1, Math.min(start, totalNumberedLines));
    const e = Math.max(s, Math.min(end, totalNumberedLines));

    const startObj = numberedLines.find(l => l.lineNumber === s);
    const endObj = numberedLines.find(l => l.lineNumber === e);

    if (!startObj || !endObj) return '';

    // Slices from startObj's raw line to endObj's raw line so stanza breaks between them are preserved
    const rawLines = currentSong.lyrics.split(/\r?\n/);
    return rawLines.slice(startObj.rawIndex, endObj.rawIndex + 1).join('\n');
  };

  // Open line annotation
  const handleLineClick = (ann: SongAnnotation) => {
    setActiveAnnotationId(ann.id);
    setDrawerMode('annotation');
    setDrawerOpen(true);
  };

  // Toggle song bio / overview panel open and closed
  const handleToggleSongBio = () => {
    if (drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio')) {
      setDrawerOpen(false);
    } else {
      setFormDescription(currentSong.description || '');
      setDrawerMode('song_bio');
      setDrawerOpen(true);
    }
  };

  // Toggle annotations panel open and closed
  const handleToggleAnnotations = () => {
    if (drawerOpen && (drawerMode === 'annotation' || drawerMode === 'edit_annotation' || drawerMode === 'add_annotation')) {
      setDrawerOpen(false);
    } else {
      if (annotations.length > 0) {
        setActiveAnnotationId(annotations[0].id);
        setDrawerMode('annotation');
        setDrawerOpen(true);
      } else if (isAdmin) {
        handleStartAddAnnotation(1);
      } else {
        handleToggleSongBio();
      }
    }
  };

  // Start adding new annotation
  const handleStartAddAnnotation = (initialLine?: number) => {
    const maxLine = Math.max(1, totalNumberedLines);
    const start = Math.min(Math.max(1, initialLine || 1), maxLine);
    setFormStartLine(start);
    setFormEndLine(start);
    setFormNote('');
    setDrawerMode('add_annotation');
    setDrawerOpen(true);
  };

  // Start editing active annotation
  const handleStartEditAnnotation = (ann: SongAnnotation) => {
    setFormStartLine(ann.startLine);
    setFormEndLine(ann.endLine);
    setFormNote(ann.note);
    setDrawerMode('edit_annotation');
  };

  // Save annotation (add or edit)
  const handleSaveAnnotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNote.trim()) return;

    setSaving(true);
    try {
      const snippet = getLinesSnippet(formStartLine, formEndLine);
      const isEditing = drawerMode === 'edit_annotation' && activeAnnotationId;

      const saved = await saveSongAnnotation(currentSong.id, {
        id: isEditing ? activeAnnotationId : undefined,
        startLine: Math.min(formStartLine, formEndLine),
        endLine: Math.max(formStartLine, formEndLine),
        text: snippet,
        note: formNote.trim(),
      });

      setActiveAnnotationId(saved.id);
      setDrawerMode('annotation');
      showToast(isEditing ? 'Annotation updated' : 'Annotation published');
    } catch (err: any) {
      console.error('Failed to save annotation:', err);
      showToast('Error saving annotation');
    } finally {
      setSaving(false);
    }
  };

  // Delete annotation
  const handleDeleteAnnotation = async (annId: string) => {
    setSaving(true);
    try {
      await deleteSongAnnotation(currentSong.id, annId);
      setConfirmDeleteId(null);
      if (activeAnnotationId === annId) {
        setActiveAnnotationId(null);
        setDrawerMode(currentSong.description ? 'song_bio' : 'song_bio');
      }
      showToast('Annotation removed');
    } catch (err: any) {
      console.error('Failed to delete annotation:', err);
      showToast('Error deleting annotation');
    } finally {
      setSaving(false);
    }
  };

  // Save song description
  const handleSaveDescription = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSongDescription(currentSong.id, formDescription.trim());
      setDrawerMode('song_bio');
      showToast('Song overview updated');
    } catch (err: any) {
      console.error('Failed to save description:', err);
      showToast('Error saving overview');
    } finally {
      setSaving(false);
    }
  };

  // Navigation between annotations
  const currentAnnIndex = annotations.findIndex(a => a.id === activeAnnotationId);
  const prevAnnotation = currentAnnIndex > 0 ? annotations[currentAnnIndex - 1] : null;
  const nextAnnotation = currentAnnIndex >= 0 && currentAnnIndex < annotations.length - 1 ? annotations[currentAnnIndex + 1] : null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/95 text-white flex flex-col overflow-hidden backdrop-blur-xl"
        >
          {/* Subtle atmospheric ambient glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-blue-950/15 to-zinc-950/40 pointer-events-none" />

          {/* Feedback Toast */}
          <AnimatePresence>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-zinc-900 border border-amber-400/50 text-amber-200 px-4 py-2 rounded-full text-xs font-bold shadow-2xl flex items-center gap-2"
              >
                <Check size={14} className="text-amber-400" />
                {feedback}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Top Bar Header */}
          <header className="relative z-20 flex justify-between items-center px-4 sm:px-8 md:px-12 py-4 border-b border-white/5 bg-zinc-950/40 backdrop-blur-md flex-shrink-0 gap-3">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <img 
                src={currentSong.cover} 
                alt={currentSong.title}
                className="w-11 h-11 sm:w-14 sm:h-14 rounded-md shadow-2xl border border-white/10 flex-shrink-0 object-cover" 
                referrerPolicy="no-referrer" 
              />
              <div className="flex flex-col min-w-0">
                <span className="text-sm sm:text-xl font-black tracking-tight truncate">{currentSong.title}</span>
                <span className="text-xs sm:text-sm text-spotify-green font-bold truncate">{currentSong.artist}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              {/* Quick toggle to Song Overview */}
              <button
                onClick={handleToggleSongBio}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio')
                    ? 'bg-amber-400 text-black font-extrabold shadow-lg shadow-amber-400/20'
                    : 'bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white'
                }`}
                title={drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio') ? "Hide About Track panel" : "View About this Song overview"}
              >
                <BookOpen size={14} className={drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio') ? 'text-black' : 'text-amber-400'} />
                <span className="hidden sm:inline">
                  {drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio') ? 'Hide About' : 'About Track'}
                </span>
                <span className="sm:hidden">
                  {drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio') ? 'Hide' : 'About'}
                </span>
              </button>

              {/* Annotations counter pill */}
              <button
                onClick={handleToggleAnnotations}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  drawerOpen && (drawerMode === 'annotation' || drawerMode === 'edit_annotation' || drawerMode === 'add_annotation')
                    ? 'bg-amber-400 text-black font-extrabold shadow-lg shadow-amber-400/20'
                    : 'bg-zinc-900 border border-amber-400/30 text-amber-300 hover:bg-zinc-800'
                }`}
                title={drawerOpen && (drawerMode === 'annotation' || drawerMode === 'edit_annotation' || drawerMode === 'add_annotation') ? "Hide notes panel" : "Browse notes & explanations"}
              >
                <Sparkles size={13} className={drawerOpen && (drawerMode === 'annotation' || drawerMode === 'edit_annotation' || drawerMode === 'add_annotation') ? 'text-black' : 'text-amber-400'} />
                <span>{annotations.length} {annotations.length === 1 ? 'Note' : 'Notes'}</span>
              </button>

              {/* Admin "+ Add Annotation" button */}
              {isAdmin && (
                <button
                  onClick={() => handleStartAddAnnotation(1)}
                  className="flex items-center gap-1.5 bg-spotify-green hover:bg-spotify-green/90 text-black px-3 py-1.5 rounded-full text-xs font-black transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  title="Add new editorial note"
                >
                  <Plus size={14} />
                  <span className="hidden md:inline">Add Note</span>
                </button>
              )}

              {/* Copy Share Link button */}
              <button
                type="button"
                onClick={handleCopyLink}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                  copiedLink
                    ? 'bg-spotify-green/20 border-spotify-green/50 text-spotify-green'
                    : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:text-white hover:bg-zinc-800'
                }`}
                title="Copy shareable link to this song"
                aria-label="Copy link to song"
              >
                {copiedLink ? <Check size={14} /> : <Link2 size={14} />}
                <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Copy Link'}</span>
              </button>

              {/* Close Lyrics View button */}
              <button 
                onClick={handleClose}
                aria-label="Close lyrics"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all hover:scale-110 active:scale-95 flex-shrink-0 cursor-pointer ml-1"
              >
                <X size={18} className="text-zinc-300" />
              </button>
            </div>
          </header>

          {/* Main Layout Area: Lyrics on left/center, Genius Drawer on right */}
          <div className="relative z-10 flex-1 flex overflow-hidden">
            {/* Backdrop on mobile / small screens to dismiss drawer */}
            {drawerOpen && (
              <div 
                className="fixed inset-0 bg-black/60 z-30 sm:hidden backdrop-blur-xs cursor-pointer"
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
                title="Click to dismiss panel"
              />
            )}

            {/* Lyrics Scrollable Area */}
            <main 
              className={`flex-1 overflow-y-auto px-4 sm:px-8 md:px-16 py-8 transition-all duration-300 ${
                drawerOpen ? 'lg:pr-8' : ''
              }`}
            >
              <div className="max-w-3xl mx-auto pb-32">
                {/* Editorial "About Track" Hero Card (if song description exists) */}
                {currentSong.description && (
                  <div 
                    onClick={handleToggleSongBio}
                    className="mb-8 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-zinc-900/80 to-zinc-900/60 border border-amber-500/20 hover:border-amber-400/50 transition-all cursor-pointer group shadow-xl"
                  >
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2 text-amber-400 text-xs font-black uppercase tracking-wider">
                        <BookOpen size={14} />
                        <span>About {currentSong.title}</span>
                      </div>
                      <span className="text-xs text-amber-400 group-hover:translate-x-1 transition-transform flex items-center gap-1 font-bold">
                        {drawerOpen && (drawerMode === 'song_bio' || drawerMode === 'edit_bio') ? 'Hide story ↑' : 'Read story →'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2 leading-relaxed">
                      {currentSong.description}
                    </p>
                  </div>
                )}

                {/* If no description exists and user is admin, show convenient add banner */}
                {!currentSong.description && isAdmin && (
                  <div className="mb-6 p-3.5 rounded-xl bg-zinc-900/60 border border-dashed border-zinc-700 flex items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-400">No song overview written yet.</span>
                    <button
                      onClick={() => {
                        setFormDescription('');
                        setDrawerMode('edit_bio');
                        setDrawerOpen(true);
                      }}
                      className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} /> Add Song Overview
                    </button>
                  </div>
                )}

                {/* Section Header */}
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-[0.4em] opacity-40 mb-6 flex items-center justify-center gap-4">
                  <div className="h-[1px] w-6 sm:w-10 bg-current" />
                  <span>Lyrics & Annotations</span>
                  <div className="h-[1px] w-6 sm:w-10 bg-current" />
                </div>

                {/* Note guidance tooltip */}
                {annotations.length > 0 && (
                  <div className="mb-6 text-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/20 text-[11px] text-amber-300/90 font-medium">
                      <Sparkles size={12} className="text-amber-400" />
                      Click on highlighted lines to view Genius-style explanations
                    </span>
                  </div>
                )}

                {/* Lines Container */}
                <div className="space-y-1 font-sans text-base sm:text-lg md:text-xl font-bold leading-relaxed sm:leading-loose select-text">
                  {parsedLines.map((item, idx) => {
                    if (item.isEmpty || item.lineNumber === null) {
                      return <div key={`empty-${idx}`} className="h-6" />;
                    }

                    const lineNum = item.lineNumber;
                    const matchingAnnotation = annotations.find(
                      a => lineNum >= a.startLine && lineNum <= a.endLine
                    );
                    const isSelected = activeAnnotation?.id === matchingAnnotation?.id;

                    return (
                      <div 
                        key={`line-${idx}`} 
                        className="group flex items-baseline gap-3 relative py-0.5 rounded px-2 -mx-2 hover:bg-white/5 transition-colors"
                      >
                        {/* Line number indicator (only non-empty lines are counted) */}
                        <span className="text-[11px] font-mono text-zinc-600 group-hover:text-zinc-400 w-6 text-right select-none flex-shrink-0 transition-colors">
                          {lineNum}
                        </span>

                        {/* Line content */}
                        <div className="flex-1 min-w-0">
                          {matchingAnnotation ? (
                            <button
                              type="button"
                              onClick={() => handleLineClick(matchingAnnotation)}
                              className={`text-left inline transition-all rounded px-1.5 py-0.5 cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-400 text-black font-extrabold shadow-lg shadow-amber-400/30'
                                  : 'bg-amber-400/20 text-amber-200 border-b-2 border-amber-400/80 hover:bg-amber-400/35 hover:text-white'
                              }`}
                              title={`Lines ${matchingAnnotation.startLine}-${matchingAnnotation.endLine}: Click to view note`}
                            >
                              {item.text}
                            </button>
                          ) : (
                            <span className="text-zinc-200 group-hover:text-white transition-colors">
                              {item.text}
                            </span>
                          )}
                        </div>

                        {/* Quick admin action on hover */}
                        {isAdmin && !matchingAnnotation && (
                          <button
                            onClick={() => handleStartAddAnnotation(lineNum)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-500 hover:text-spotify-green p-1 cursor-pointer flex-shrink-0"
                            title={`Annotate Line ${lineNum}`}
                          >
                            <Plus size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </main>

            {/* Genius Side Drawer */}
            <AnimatePresence>
              {drawerOpen && (
                <motion.aside
                  initial={{ x: '100%', opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: '100%', opacity: 0 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                  className="fixed inset-y-0 right-0 z-40 w-full sm:w-[440px] md:w-[480px] bg-zinc-950/95 border-l border-white/10 shadow-2xl flex flex-col backdrop-blur-2xl"
                >
                  {/* Drawer Header */}
                  <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-zinc-900/60 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      {drawerMode === 'song_bio' || drawerMode === 'edit_bio' ? (
                        <>
                          <div className="p-1.5 rounded-lg bg-amber-400/10 text-amber-400">
                            <BookOpen size={16} />
                          </div>
                          <div>
                            <span className="text-xs font-black uppercase tracking-wider text-amber-400 block">Editorial Overview</span>
                            <span className="text-xs text-zinc-400 truncate max-w-[200px] block">{currentSong.title}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="p-1.5 rounded-lg bg-amber-400/10 text-amber-400">
                            <Sparkles size={16} />
                          </div>
                          <div>
                            <span className="text-xs font-black uppercase tracking-wider text-amber-400 block">
                              {drawerMode === 'add_annotation' ? 'New Annotation' : 'Song Annotation'}
                            </span>
                            {activeAnnotation && (
                              <span className="text-xs text-zinc-400 block">
                                {activeAnnotation.startLine === activeAnnotation.endLine 
                                  ? `Line ${activeAnnotation.startLine}` 
                                  : `Lines ${activeAnnotation.startLine}–${activeAnnotation.endLine}`}
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Prev / Next annotations when in annotation viewing mode */}
                      {drawerMode === 'annotation' && annotations.length > 1 && (
                        <div className="flex items-center gap-1 mr-2 border-r border-white/10 pr-2">
                          <button
                            disabled={!prevAnnotation}
                            onClick={() => prevAnnotation && handleLineClick(prevAnnotation)}
                            className="p-1.5 rounded-md hover:bg-white/10 disabled:opacity-20 disabled:cursor-not-allowed text-zinc-300 transition-colors cursor-pointer"
                            title="Previous annotation"
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <span className="text-[11px] font-mono text-zinc-400">
                            {currentAnnIndex + 1}/{annotations.length}
                          </span>
                          <button
                            disabled={!nextAnnotation}
                            onClick={() => nextAnnotation && handleLineClick(nextAnnotation)}
                            className="p-1.5 rounded-md hover:bg-white/10 disabled:opacity-20 disabled:cursor-not-allowed text-zinc-300 transition-colors cursor-pointer"
                            title="Next annotation"
                          >
                            <ChevronRight size={16} />
                          </button>
                        </div>
                      )}

                      <button
                        onClick={() => setDrawerOpen(false)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white text-xs font-bold transition-all cursor-pointer border border-white/10 shadow-sm active:scale-95"
                        title="Hide panel"
                        aria-label="Hide panel"
                      >
                        <X size={15} />
                        <span>Hide</span>
                      </button>
                    </div>
                  </div>

                  {/* Drawer Body */}
                  <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
                    {/* MODE 1: Viewing Line Annotation */}
                    {drawerMode === 'annotation' && activeAnnotation && (
                      <div className="space-y-6">
                        {/* Quoted Lyric Snippet */}
                        <div className="space-y-2">
                          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Quoted Lyrics</span>
                          <blockquote className="p-4 rounded-xl bg-zinc-900/90 border-l-4 border-amber-400 text-amber-100 font-serif italic text-sm sm:text-base leading-relaxed shadow-inner whitespace-pre-line">
                            "{getLinesSnippet(activeAnnotation.startLine, activeAnnotation.endLine) || activeAnnotation.text}"
                          </blockquote>
                        </div>

                        {/* Annotation Note / Commentary */}
                        <div className="space-y-2">
                          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Explanation & Trivia</span>
                          <div className="text-zinc-200 text-sm sm:text-base leading-relaxed whitespace-pre-wrap font-sans bg-zinc-900/40 p-4 rounded-xl border border-white/5">
                            {activeAnnotation.note}
                          </div>
                        </div>

                        {/* Attribution badge */}
                        <div className="flex items-center justify-between pt-4 border-t border-white/10 text-xs text-zinc-400">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-400 flex items-center justify-center font-bold text-[10px]">
                              ★
                            </div>
                            <span className="font-semibold text-zinc-300">dullStar Verified Editorial</span>
                          </div>
                          {activeAnnotation.updatedAt && (
                            <span className="text-[11px] text-zinc-400 font-mono">
                              {new Date(activeAnnotation.updatedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        {/* Footer Controls */}
                        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                          <button
                            onClick={() => setDrawerOpen(false)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-all cursor-pointer"
                          >
                            <X size={13} /> Hide Note
                          </button>

                          {isAdmin && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleStartEditAnnotation(activeAnnotation)}
                                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition-all cursor-pointer"
                              >
                                <Edit3 size={13} /> Edit Note
                              </button>

                              {confirmDeleteId === activeAnnotation.id ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-red-400 font-bold">Confirm?</span>
                                  <button
                                    onClick={() => handleDeleteAnnotation(activeAnnotation.id)}
                                    disabled={saving}
                                    className="px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer"
                                  >
                                    Yes, Delete
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-3 py-1.5 rounded-full bg-zinc-800 text-zinc-300 text-xs transition-colors cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setConfirmDeleteId(activeAnnotation.id)}
                                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold transition-all cursor-pointer"
                                >
                                  <Trash2 size={13} /> Delete Note
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* MODE 2: Viewing Song Bio / Overview */}
                    {drawerMode === 'song_bio' && (
                      <div className="space-y-6">
                        <div className="space-y-2">
                          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                            About "{currentSong.title}"
                          </h3>
                          <p className="text-xs text-spotify-green font-bold">
                            {currentSong.album} • dullStar
                          </p>
                        </div>

                        {currentSong.description ? (
                          <div className="text-zinc-200 text-sm sm:text-base leading-relaxed whitespace-pre-wrap bg-zinc-900/60 p-5 rounded-2xl border border-white/5 shadow-inner">
                            {currentSong.description}
                          </div>
                        ) : (
                          <div className="p-8 text-center rounded-2xl bg-zinc-900/40 border border-white/5 space-y-3">
                            <Info size={32} className="mx-auto text-zinc-500" />
                            <p className="text-sm text-zinc-400">
                              No song description has been added yet for this track.
                            </p>
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  setFormDescription('');
                                  setDrawerMode('edit_bio');
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 text-black text-xs font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer"
                              >
                                <Plus size={14} /> Add Song Overview
                              </button>
                            )}
                          </div>
                        )}

                        {/* Annotations summary in this song */}
                        <div className="pt-4 border-t border-white/10 space-y-3">
                          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 block">
                            Annotated Lyrics in this Track ({annotations.length})
                          </span>
                          {annotations.length === 0 ? (
                            <p className="text-xs text-zinc-500 italic">No line annotations yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {annotations.map(ann => (
                                <div
                                  key={ann.id}
                                  onClick={() => handleLineClick(ann)}
                                  className="p-3 rounded-xl bg-zinc-900/50 hover:bg-zinc-800/80 border border-white/5 cursor-pointer transition-all group"
                                >
                                  <div className="flex items-center justify-between text-xs mb-1">
                                    <span className="font-mono text-amber-400 font-bold">
                                      Lines {ann.startLine}–{ann.endLine}
                                    </span>
                                    <span className="text-[11px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                                      View note →
                                    </span>
                                  </div>
                                  <p className="text-xs text-zinc-300 font-serif italic truncate">
                                    "{ann.text}"
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Footer controls for bio */}
                        <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                          <button
                            onClick={() => setDrawerOpen(false)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-all cursor-pointer"
                          >
                            <X size={13} /> Hide Panel
                          </button>

                          {isAdmin && (
                            <button
                              onClick={() => {
                                setFormDescription(currentSong.description || '');
                                setDrawerMode('edit_bio');
                              }}
                              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold transition-all cursor-pointer"
                            >
                              <Edit3 size={13} /> {currentSong.description ? 'Edit Song Overview' : 'Add Overview'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* MODE 3: Add or Edit Line Annotation Form */}
                    {(drawerMode === 'add_annotation' || drawerMode === 'edit_annotation') && (
                      <form onSubmit={handleSaveAnnotation} className="space-y-5">
                        <div className="space-y-1">
                          <h4 className="text-base font-bold text-white">
                            {drawerMode === 'add_annotation' ? 'Create Line Annotation' : 'Edit Line Annotation'}
                          </h4>
                          <p className="text-xs text-zinc-400">
                            Select the lyric line range and add your explanation or background trivia.
                          </p>
                        </div>

                        {/* Line Range Selectors */}
                        <div className="grid grid-cols-2 gap-3 bg-zinc-900/60 p-3.5 rounded-xl border border-white/5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold uppercase text-zinc-400">Start Line</label>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(1, totalNumberedLines)}
                              value={formStartLine}
                              onChange={e => {
                                const val = parseInt(e.target.value) || 1;
                                setFormStartLine(val);
                                if (val > formEndLine) setFormEndLine(val);
                              }}
                              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2 text-sm text-white font-mono outline-none focus:border-amber-400"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold uppercase text-zinc-400">End Line</label>
                            <input
                              type="number"
                              min={formStartLine}
                              max={Math.max(1, totalNumberedLines)}
                              value={formEndLine}
                              onChange={e => setFormEndLine(parseInt(e.target.value) || formStartLine)}
                              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2 text-sm text-white font-mono outline-none focus:border-amber-400"
                            />
                          </div>
                        </div>

                        {/* Live Snippet Preview */}
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold uppercase text-zinc-400">
                            Selected Lines Preview ({formStartLine} to {formEndLine})
                          </label>
                          <div className="p-3.5 rounded-xl bg-zinc-900/90 border-l-4 border-amber-400 text-amber-100 font-serif italic text-xs leading-relaxed max-h-32 overflow-y-auto whitespace-pre-line">
                            "{getLinesSnippet(formStartLine, formEndLine) || '(No lines in this range)'}"
                          </div>
                        </div>

                        {/* Note Commentary */}
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold uppercase text-zinc-400">
                            Editorial Explanation / Trivia Note
                          </label>
                          <textarea
                            required
                            rows={6}
                            value={formNote}
                            onChange={e => setFormNote(e.target.value)}
                            placeholder="Explain the meaning, references, context, or trivia behind these lines..."
                            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-3 text-sm text-white outline-none focus:border-amber-400 leading-relaxed resize-y font-sans"
                          />
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-end gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (activeAnnotationId && drawerMode === 'edit_annotation') {
                                setDrawerMode('annotation');
                              } else {
                                setDrawerMode('song_bio');
                              }
                            }}
                            className="px-4 py-2 rounded-full text-xs font-bold text-zinc-400 hover:text-white transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={saving || !formNote.trim()}
                            className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black text-xs font-black shadow-lg shadow-amber-400/20 transition-all cursor-pointer flex items-center gap-1.5"
                          >
                            {saving ? 'Saving...' : drawerMode === 'add_annotation' ? 'Publish Annotation' : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* MODE 4: Edit Song Overview Form */}
                    {drawerMode === 'edit_bio' && (
                      <form onSubmit={handleSaveDescription} className="space-y-5">
                        <div className="space-y-1">
                          <h4 className="text-base font-bold text-white">Edit Song Overview</h4>
                          <p className="text-xs text-zinc-400">
                            Write an overarching story, background, theme, or trivia for "{currentSong.title}".
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold uppercase text-zinc-400">Overview / About the Track</label>
                          <textarea
                            rows={8}
                            value={formDescription}
                            onChange={e => setFormDescription(e.target.value)}
                            placeholder="Enter the overarching story, production trivia, artistic theme, or narrative background..."
                            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-3.5 text-sm text-white outline-none focus:border-amber-400 leading-relaxed resize-y font-sans"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => setDrawerMode('song_bio')}
                            className="px-4 py-2 rounded-full text-xs font-bold text-zinc-400 hover:text-white transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black text-xs font-black shadow-lg shadow-amber-400/20 transition-all cursor-pointer"
                          >
                            {saving ? 'Saving...' : 'Save Overview'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
