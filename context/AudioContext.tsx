"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { DEFAULT_RECITER_ID, RECITERS } from "@/lib/reciters";

export type RepeatMode = "off" | "1" | "3" | "inf";

export interface VerseTimestamp {
  verse_key: string;
  timestamp_from: number;
  timestamp_to: number;
}

interface CachedRecitation {
  audioUrl: string;
  timestamps: VerseTimestamp[];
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
  repeatMode: RepeatMode;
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
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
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
  }, []);

  // Create persistent audio element with Hifz verse repeat + auto-advance to next surah
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      const tSec = audio.currentTime;
      setCurrentTime(tSec);

      const mode = repeatModeRef.current;
      const list = timestampsRef.current;
      if (mode === "off" || list.length === 0) return;

      const ms = tSec * 1000;
      const current = list.find((ts) => ms >= ts.timestamp_from && ms < ts.timestamp_to);
      if (!current) return;

      if (!loopVerseRef.current || loopVerseRef.current.key !== current.verse_key) {
        loopVerseRef.current = {
          key: current.verse_key,
          remaining: mode === "inf" ? Infinity : mode === "3" ? 2 : 1,
        };
      }

      // Loop cleanly right before the verse ends
      if (ms >= current.timestamp_to - 120 && loopVerseRef.current.remaining > 0) {
        if (Number.isFinite(loopVerseRef.current.remaining)) {
          loopVerseRef.current.remaining -= 1;
        }
        audio.currentTime = current.timestamp_from / 1000;
      }
    };

    const handleLoadedMetadata = () => setDuration(audio.duration || 0);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      // Auto-advance to the next surah when finished (unless repeating infinitely)
      const currentSurah = surahIdRef.current;
      if (currentSurah && currentSurah < 114 && repeatModeRef.current !== "inf") {
        loadAndPlayRef.current?.(currentSurah + 1, reciterIdRef.current, undefined, true);
      }
    };
    const handleError = () => {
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

    return () => {
      audio.pause();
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
      setSurahId(targetSurahId);
      setError(null);
      setIsLoading(true);

      try {
        const rec = await fetchRecitation(targetReciterId, targetSurahId);
        if (reqId !== requestIdRef.current) return;

        setTimestamps(rec.timestamps);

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

  const cycleRepeatMode = useCallback(() => {
    loopVerseRef.current = null;
    setRepeatMode((prev) => {
      const idx = REPEAT_ORDER.indexOf(prev);
      return REPEAT_ORDER[(idx + 1) % REPEAT_ORDER.length];
    });
  }, []);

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
