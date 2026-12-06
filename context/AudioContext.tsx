"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";
import { DEFAULT_RECITER_ID, RECITERS } from "@/lib/reciters";

export type RepeatMode = "off" | "1" | "3" | "inf";

export interface VerseTimestamp {
  verse_key: string;
  timestamp_from: number;
  timestamp_to: number;
}

/** One recited word: absolute ms within the chapter audio file. */
export interface WordSegment {
  verseKey: string;
  position: number;
  from: number;
  to: number;
}

interface CachedRecitation {
  audioUrl: string;
  timestamps: VerseTimestamp[];
  /** Time-sorted word segments for the whole chapter; empty when the reciter has no word timing. */
  words: WordSegment[];
}

export type ActiveWord = { verseKey: string; position: number } | null;

/** Flatten quran.com verse timestamps' `segments` ([wordPosition, fromMs, toMs]) into one time-sorted list. */
export function parseWordSegments(rawTimestamps: unknown): WordSegment[] {
  if (!Array.isArray(rawTimestamps)) return [];
  const words: WordSegment[] = [];
  for (const ts of rawTimestamps) {
    const verseKey = ts?.verse_key;
    if (typeof verseKey !== "string" || !Array.isArray(ts.segments)) continue;
    for (const seg of ts.segments) {
      // Malformed entries ([pos] or [pos, from]) appear in some recordings; skip them.
      if (!Array.isArray(seg) || seg.length < 3) continue;
      const position = Number(seg[0]);
      const from = Number(seg[1]);
      const to = Number(seg[2]);
      if (!Number.isFinite(position) || !Number.isFinite(from) || !Number.isFinite(to)) continue;
      if (position < 1 || to <= from) continue;
      words.push({ verseKey, position, from, to });
    }
  }
  // Time order is the only reliable key: segments can stray outside their verse's bounds and
  // positions can repeat within a verse (e.g. the "kids repeat" recordings).
  words.sort((a, b) => a.from - b.from);
  return words;
}

/** Largest gap (ms) between two words of the same verse over which the previous word stays lit. */
const WORD_GAP_HOLD_MS = 600;

/** Word being recited at `ms`, holding the previous word across short in-verse gaps to avoid flicker. */
export function findWordAt(words: WordSegment[], ms: number): WordSegment | null {
  if (words.length === 0 || ms < words[0].from) return null;
  // Last segment whose start is <= ms.
  let lo = 0;
  let hi = words.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (words[mid].from <= ms) lo = mid;
    else hi = mid - 1;
  }
  const seg = words[lo];
  if (ms < seg.to) return seg;
  const next = words[lo + 1];
  if (next && next.verseKey === seg.verseKey && ms < next.from && next.from - seg.to <= WORD_GAP_HOLD_MS) {
    return seg;
  }
  return null;
}

/* Active-word store: updated many times per second while playing, so it lives outside React
   state. Consumers subscribe directly (useWordHighlight) or via useActiveWord(). */
let activeWordSnapshot: ActiveWord = null;
const activeWordListeners = new Set<() => void>();

function setActiveWord(next: WordSegment | null) {
  const prev = activeWordSnapshot;
  if (prev === null && next === null) return;
  if (prev && next && prev.verseKey === next.verseKey && prev.position === next.position) return;
  activeWordSnapshot = next ? { verseKey: next.verseKey, position: next.position } : null;
  activeWordListeners.forEach((l) => l());
}

export function subscribeActiveWord(listener: () => void): () => void {
  activeWordListeners.add(listener);
  return () => {
    activeWordListeners.delete(listener);
  };
}

export function getActiveWord(): ActiveWord {
  return activeWordSnapshot;
}

/** The word currently being recited, or null (no audio, between verses, or no word timing for this reciter). */
export function useActiveWord(): ActiveWord {
  return useSyncExternalStore(subscribeActiveWord, getActiveWord, () => null);
}

interface AudioContextType {
  reciterId: number;
  setReciterId: (id: number) => void;
  surahId: number | null;
  isPlaying: boolean;
  isLoading: boolean;
  /** Error code; the player maps it to a translated message (audio.loadFailed / audio.recitationFailed). */
  error: "loadFailed" | "recitationFailed" | null;
  currentTime: number;
  duration: number;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  /** Verse repeat: "1" = each verse plays once more (2×), "3" = three more (4×), "inf" = until changed. Persisted. */
  repeatMode: RepeatMode;
  setRepeatMode: (mode: RepeatMode) => void;
  cycleRepeatMode: () => void;
  activeVerseKey: string | null;
  playSurah: (surahId: number, startVerseKey?: string) => Promise<void>;
  togglePlay: () => void;
  seekTo: (seconds: number) => void;
  nextVerse: () => void;
  prevVerse: () => void;
  closePlayer: () => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

const RECITER_STORAGE_KEY = "quran-reciter-id";
const SPEED_STORAGE_KEY = "quran-playback-rate";
const REPEAT_STORAGE_KEY = "quran-repeat-mode";
const REPEAT_ORDER: RepeatMode[] = ["off", "1", "3", "inf"];

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [reciterId, setReciterIdState] = useState<number>(DEFAULT_RECITER_ID);
  const [surahId, setSurahId] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<"loadFailed" | "recitationFailed" | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [repeatMode, setRepeatModeState] = useState<RepeatMode>("off");
  const [timestamps, setTimestamps] = useState<VerseTimestamp[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, CachedRecitation>>(new Map());
  const requestIdRef = useRef(0);
  const reciterIdRef = useRef(reciterId);
  const surahIdRef = useRef(surahId);
  const playbackRateRef = useRef(playbackRate);
  const isPlayingRef = useRef(isPlaying);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  const timestampsRef = useRef<VerseTimestamp[]>(timestamps);
  const wordsRef = useRef<WordSegment[]>([]);
  const loopVerseRef = useRef<{ key: string; remaining: number } | null>(null);
  const loadAndPlayRef = useRef<
    ((s: number, r: number, v?: string, play?: boolean) => Promise<void>) | null
  >(null);

  reciterIdRef.current = reciterId;
  surahIdRef.current = surahId;
  playbackRateRef.current = playbackRate;
  isPlayingRef.current = isPlaying;
  repeatModeRef.current = repeatMode;
  timestampsRef.current = timestamps;

  useEffect(() => {
    const savedReciter = Number(localStorage.getItem(RECITER_STORAGE_KEY));
    if (savedReciter && RECITERS.some((r) => r.id === savedReciter)) {
      setReciterIdState(savedReciter);
    }
    const savedRate = Number(localStorage.getItem(SPEED_STORAGE_KEY));
    if ([0.75, 1, 1.25, 1.5].includes(savedRate)) {
      setPlaybackRateState(savedRate);
    }
    const savedRepeat = localStorage.getItem(REPEAT_STORAGE_KEY) as RepeatMode | null;
    if (savedRepeat && REPEAT_ORDER.includes(savedRepeat)) {
      setRepeatModeState(savedRepeat);
    }
  }, []);

  // Create persistent audio element with Hifz verse repeat + auto-advance to next surah
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    // Word tracking: rAF while playing for smooth sync; timeupdate/seeked cover paused seeks,
    // background tabs (rAF suspended) and environments without rAF.
    let rafId: number | null = null;
    const syncWord = () => {
      setActiveWord(audio.src ? findWordAt(wordsRef.current, audio.currentTime * 1000) : null);
    };
    // Verse repeat. Runs from timeupdate and every animation frame: timeupdate alone can be
    // ~250ms apart, which skips the end-of-verse window. Overshoot-tolerant: the loop verse is
    // looked up by key, so crossing into the next verse between checks still snaps back.
    // Manual seeks / verse skips clear loopVerseRef, so they never snap back.
    const checkVerseLoop = () => {
      const mode = repeatModeRef.current;
      const list = timestampsRef.current;
      if (mode === "off" || list.length === 0) return;

      const ms = audio.currentTime * 1000;
      const loop = loopVerseRef.current;
      if (loop && loop.remaining > 0) {
        const verse = list.find((ts) => ts.verse_key === loop.key);
        // Loop cleanly right before the verse ends
        if (verse && ms >= verse.timestamp_to - 120) {
          if (Number.isFinite(loop.remaining)) loop.remaining -= 1;
          audio.currentTime = verse.timestamp_from / 1000;
          return;
        }
      }

      const current = list.find((ts) => ms >= ts.timestamp_from && ms < ts.timestamp_to);
      if (current && (!loop || loop.key !== current.verse_key)) {
        loopVerseRef.current = {
          key: current.verse_key,
          remaining: mode === "inf" ? Infinity : mode === "3" ? 3 : 1,
        };
      }
    };

    const tick = () => {
      syncWord();
      checkVerseLoop();
      rafId = audio.paused ? null : requestAnimationFrame(tick);
    };
    const startWordLoop = () => {
      if (rafId !== null || typeof requestAnimationFrame !== "function") return;
      rafId = requestAnimationFrame(tick);
    };
    const stopWordLoop = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      syncWord();
      checkVerseLoop();
    };

    const handleLoadedMetadata = () => setDuration(audio.duration || 0);
    const handlePlay = () => {
      setIsPlaying(true);
      startWordLoop();
    };
    const handlePause = () => {
      setIsPlaying(false);
      stopWordLoop();
      syncWord();
    };
    const handleEnded = () => {
      // The last verse can reach the end of the file before a loop check lands in its tail.
      const loop = loopVerseRef.current;
      if (repeatModeRef.current !== "off" && loop && loop.remaining > 0) {
        const verse = timestampsRef.current.find((ts) => ts.verse_key === loop.key);
        if (verse) {
          if (Number.isFinite(loop.remaining)) loop.remaining -= 1;
          audio.currentTime = verse.timestamp_from / 1000;
          audio.play().catch(() => {});
          return;
        }
      }
      setIsPlaying(false);
      stopWordLoop();
      setActiveWord(null);
      // Auto-advance to the next surah when finished (unless repeating infinitely)
      const currentSurah = surahIdRef.current;
      if (currentSurah && currentSurah < 114 && repeatModeRef.current !== "inf") {
        loadAndPlayRef.current?.(currentSurah + 1, reciterIdRef.current, undefined, true);
      }
    };
    const handleError = () => {
      stopWordLoop();
      setActiveWord(null);
      setIsLoading(false);
      setIsPlaying(false);
      setError("loadFailed");
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);
    audio.addEventListener("seeked", syncWord);

    return () => {
      audio.pause();
      stopWordLoop();
      setActiveWord(null);
      audio.removeEventListener("seeked", syncWord);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, []);

  // Global Spacebar shortcut to play/pause when audio is loaded and user isn't typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.isContentEditable)
      ) {
        return;
      }
      const audio = audioRef.current;
      if (!audio || !audio.src) return;
      e.preventDefault();
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const fetchRecitation = useCallback(
    async (targetReciterId: number, targetSurahId: number): Promise<CachedRecitation> => {
      const cacheKey = `${targetReciterId}:${targetSurahId}`;
      const cached = cacheRef.current.get(cacheKey);
      if (cached) return cached;

      const res = await fetch(
        `https://api.quran.com/api/v4/chapter_recitations/${targetReciterId}/${targetSurahId}?segments=true`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const audioFile = data?.audio_file;
      if (!audioFile?.audio_url) {
        throw new Error("Audio unavailable for this surah");
      }

      const result: CachedRecitation = {
        audioUrl: audioFile.audio_url,
        timestamps: (audioFile.timestamps || []).map((ts: any) => ({
          verse_key: ts.verse_key,
          timestamp_from: ts.timestamp_from,
          timestamp_to: ts.timestamp_to,
        })),
        words: parseWordSegments(audioFile.timestamps),
      };
      cacheRef.current.set(cacheKey, result);
      return result;
    },
    []
  );

  const loadAndPlay = useCallback(
    async (
      targetSurahId: number,
      targetReciterId: number,
      startVerseKey?: string,
      autoPlay = true
    ) => {
      const audio = audioRef.current;
      if (!audio) return;

      const reqId = ++requestIdRef.current;
      loopVerseRef.current = null;
      // Old timing no longer matches what is about to play (new chapter or reciter).
      wordsRef.current = [];
      setActiveWord(null);
      setSurahId(targetSurahId);
      setError(null);
      setIsLoading(true);

      try {
        const rec = await fetchRecitation(targetReciterId, targetSurahId);
        if (reqId !== requestIdRef.current) return;

        setTimestamps(rec.timestamps);
        wordsRef.current = rec.words;

        const targetTs = startVerseKey
          ? rec.timestamps.find((ts) => ts.verse_key === startVerseKey)
          : undefined;
        const startSeconds = targetTs ? targetTs.timestamp_from / 1000 : 0;

        if (audio.src !== rec.audioUrl) {
          audio.src = rec.audioUrl;
          audio.load();
        }
        audio.playbackRate = playbackRateRef.current;
        audio.currentTime = startSeconds;
        setCurrentTime(startSeconds);

        if (autoPlay) {
          await audio.play();
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        console.error("Audio playback error:", err);
        setError("recitationFailed");
        setIsPlaying(false);
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [fetchRecitation]
  );

  loadAndPlayRef.current = loadAndPlay;

  const playSurah = useCallback(
    async (targetSurahId: number, startVerseKey?: string) => {
      const audio = audioRef.current;
      if (
        audio &&
        surahIdRef.current === targetSurahId &&
        !startVerseKey &&
        audio.src
      ) {
        if (audio.paused) {
          await audio.play().catch(() => {});
        } else {
          audio.pause();
        }
        return;
      }
      await loadAndPlay(targetSurahId, reciterIdRef.current, startVerseKey, true);
    },
    [loadAndPlay]
  );

  const activeVerseKey = useMemo(() => {
    if (!surahId || timestamps.length === 0) return null;
    const ms = currentTime * 1000;
    const found = timestamps.find(
      (ts) => ms >= ts.timestamp_from && ms < ts.timestamp_to
    );
    return found ? found.verse_key : null;
  }, [surahId, timestamps, currentTime]);

  const activeVerseKeyRef = useRef(activeVerseKey);
  activeVerseKeyRef.current = activeVerseKey;

  const setReciterId = useCallback(
    (newReciterId: number) => {
      setReciterIdState(newReciterId);
      localStorage.setItem(RECITER_STORAGE_KEY, String(newReciterId));
      if (surahIdRef.current) {
        const shouldPlay = isPlayingRef.current;
        loadAndPlay(
          surahIdRef.current,
          newReciterId,
          activeVerseKeyRef.current ?? undefined,
          shouldPlay
        );
      }
    },
    [loadAndPlay]
  );

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    localStorage.setItem(SPEED_STORAGE_KEY, String(rate));
  }, []);

  const setRepeatMode = useCallback((mode: RepeatMode) => {
    loopVerseRef.current = null;
    setRepeatModeState(mode);
    localStorage.setItem(REPEAT_STORAGE_KEY, mode);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    const idx = REPEAT_ORDER.indexOf(repeatModeRef.current);
    setRepeatMode(REPEAT_ORDER[(idx + 1) % REPEAT_ORDER.length]);
  }, [setRepeatMode]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    loopVerseRef.current = null;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const nextVerse = useCallback(() => {
    if (timestamps.length === 0) return;
    loopVerseRef.current = null;
    const ms = currentTime * 1000;
    const idx = timestamps.findIndex(
      (ts) => ms >= ts.timestamp_from && ms < ts.timestamp_to
    );
    const nextIdx = idx >= 0 ? Math.min(idx + 1, timestamps.length - 1) : 0;
    seekTo(timestamps[nextIdx].timestamp_from / 1000);
  }, [timestamps, currentTime, seekTo]);

  const prevVerse = useCallback(() => {
    if (timestamps.length === 0) return;
    loopVerseRef.current = null;
    const ms = currentTime * 1000;
    const idx = timestamps.findIndex(
      (ts) => ms >= ts.timestamp_from && ms < ts.timestamp_to
    );
    const prevIdx = idx > 0 ? idx - 1 : 0;
    seekTo(timestamps[prevIdx].timestamp_from / 1000);
  }, [timestamps, currentTime, seekTo]);

  const closePlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    loopVerseRef.current = null;
    wordsRef.current = [];
    setActiveWord(null);
    setSurahId(null);
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    setTimestamps([]);
    setError(null);
  }, []);

  return (
    <AudioContext.Provider
      value={{
        reciterId,
        setReciterId,
        surahId,
        isPlaying,
        isLoading,
        error,
        currentTime,
        duration,
        playbackRate,
        setPlaybackRate,
        repeatMode,
        setRepeatMode,
        cycleRepeatMode,
        activeVerseKey,
        playSurah,
        togglePlay,
        seekTo,
        nextVerse,
        prevVerse,
        closePlayer,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) {
    throw new Error("useAudio must be used within an AudioProvider");
  }
  return ctx;
}
