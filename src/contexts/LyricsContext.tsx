import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { updateSong } from '../services/db';

export interface SongAnnotation {
  id: string;
  startLine: number; // 1-based index
  endLine: number;   // 1-based index (inclusive)
  text: string;      // Lyrics snippet
  note: string;      // Explanation / editorial background
  updatedAt?: string;
  authorEmail?: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  lyrics: string;
  cover: string;
  albumId?: string;
  description?: string;
  annotations?: SongAnnotation[];
}

interface LyricsContextType {
  currentSong: Song | null;
  setCurrentSong: (song: Song | null) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  updateSongDescription: (songId: string, description: string) => Promise<void>;
  saveSongAnnotation: (songId: string, annotation: Omit<SongAnnotation, 'id'> & { id?: string }) => Promise<SongAnnotation>;
  deleteSongAnnotation: (songId: string, annotationId: string) => Promise<void>;
}

const LyricsContext = createContext<LyricsContextType | undefined>(undefined);

export function LyricsProvider({ children }: { children: ReactNode }) {
  const [currentSong, setCurrentSongState] = useState<Song | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [songCache, setSongCache] = useState<Record<string, { description?: string; annotations?: SongAnnotation[] }>>({});

  // Synchronize active song with real-time Firestore updates
  useEffect(() => {
    if (!currentSong?.id) return;

    const unsub = onSnapshot(
      doc(db, 'songs', currentSong.id),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const liveDesc = data.description !== undefined ? data.description : undefined;
          const liveAnn = Array.isArray(data.annotations) ? data.annotations : undefined;

          setSongCache(prev => ({
            ...prev,
            [docSnap.id]: {
              description: liveDesc,
              annotations: liveAnn,
            }
          }));

          setCurrentSongState(prev => {
            if (!prev || prev.id !== docSnap.id) return prev;
            return {
              ...prev,
              title: data.title || prev.title,
              lyrics: data.lyrics || prev.lyrics,
              description: liveDesc !== undefined ? liveDesc : prev.description,
              annotations: liveAnn !== undefined ? liveAnn : prev.annotations,
            };
          });
        }
      },
      (err) => {
        console.warn("Real-time song subscription warning:", err);
      }
    );

    return () => unsub();
  }, [currentSong?.id]);

  const setCurrentSong = (song: Song | null) => {
    if (!song) {
      setCurrentSongState(null);
      return;
    }

    const cached = songCache[song.id];
    const mergedSong: Song = {
      ...song,
      description: song.description !== undefined && song.description !== '' 
        ? song.description 
        : (cached?.description !== undefined ? cached.description : song.description),
      annotations: (song.annotations && song.annotations.length > 0) 
        ? song.annotations 
        : (cached?.annotations || song.annotations || []),
    };

    setCurrentSongState(mergedSong);
  };

  const updateSongDescription = async (songId: string, description: string) => {
    await updateSong(songId, { description });
    
    // Update local cache immediately
    setSongCache(prev => ({
      ...prev,
      [songId]: {
        ...prev[songId],
        description,
      }
    }));

    // Update active song state immediately
    setCurrentSongState(prev => (prev && prev.id === songId ? { ...prev, description } : prev));
  };

  const saveSongAnnotation = async (
    songId: string,
    annotation: Omit<SongAnnotation, 'id'> & { id?: string }
  ): Promise<SongAnnotation> => {
    const existingAnnotations = currentSong?.id === songId ? (currentSong.annotations || []) : (songCache[songId]?.annotations || []);
    
    let targetAnnotation: SongAnnotation;
    let nextAnnotations: SongAnnotation[];

    const now = new Date().toISOString();

    if (annotation.id) {
      targetAnnotation = {
        ...annotation,
        id: annotation.id,
        updatedAt: now,
      };
      nextAnnotations = existingAnnotations.map(item => item.id === annotation.id ? targetAnnotation : item);
    } else {
      targetAnnotation = {
        ...annotation,
        id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        updatedAt: now,
      };
      nextAnnotations = [...existingAnnotations, targetAnnotation];
    }

    nextAnnotations.sort((a, b) => a.startLine - b.startLine || a.endLine - b.endLine);

    await updateSong(songId, { annotations: nextAnnotations });

    setSongCache(prev => ({
      ...prev,
      [songId]: {
        ...prev[songId],
        annotations: nextAnnotations,
      }
    }));

    setCurrentSongState(prev => (prev && prev.id === songId ? { ...prev, annotations: nextAnnotations } : prev));
    return targetAnnotation;
  };

  const deleteSongAnnotation = async (songId: string, annotationId: string) => {
    const existingAnnotations = currentSong?.id === songId ? (currentSong.annotations || []) : (songCache[songId]?.annotations || []);
    const nextAnnotations = existingAnnotations.filter(a => a.id !== annotationId);

    await updateSong(songId, { annotations: nextAnnotations });

    setSongCache(prev => ({
      ...prev,
      [songId]: {
        ...prev[songId],
        annotations: nextAnnotations,
      }
    }));

    setCurrentSongState(prev => (prev && prev.id === songId ? { ...prev, annotations: nextAnnotations } : prev));
  };

  return (
    <LyricsContext.Provider
      value={{
        currentSong,
        setCurrentSong,
        isOpen,
        setIsOpen,
        updateSongDescription,
        saveSongAnnotation,
        deleteSongAnnotation,
      }}
    >
      {children}
    </LyricsContext.Provider>
  );
}

export function useLyrics() {
  const context = useContext(LyricsContext);
  if (context === undefined) {
    throw new Error('useLyrics must be used within a LyricsProvider');
  }
  return context;
}
