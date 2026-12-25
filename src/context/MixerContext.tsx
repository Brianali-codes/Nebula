import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  EMPTY_MIX,
  mixerEngine,
  TRACKS,
  type TrackCategory,
  type TrackId,
  type TrackMeta,
} from '../audio/mixerEngine';
import {
  loadCustomTracks,
  removeCustomTrack,
  saveNewCustomTrack,
  toCustomTrackMeta,
  type StoredCustomTrack,
} from '../utils/customTracks';
import {
  BUILT_IN_PRESETS,
  DEFAULT_PREFS,
  mixesMatch,
  normalizeMix,
  THEMES,
  type MixState,
  type Preset,
  type ThemePalette,
  type UserPrefs,
} from '../constants/mixerData';
import { isLanguagePreference } from '../i18n/types';
import { localizePreset, localizeTrack } from '../i18n/contentTranslations';
import { haptics } from '../utils/haptics';
import {
  buildInsightsSummary,
  computeCurrentStreak,
  createEmptyDay,
  EMPTY_INSIGHTS,
  getLocalDateKey,
  loadInsights,
  saveInsights,
  type DailyInsight,
  type InsightsData,
  type InsightsSummary,
} from '../utils/insightsStore';

const PRESETS_STORAGE_KEY = '@ambient_mixer_presets_v1';
const PREFS_STORAGE_KEY = '@ambient_mixer_prefs_v2';

export interface PomoPreset {
  id: string;
  label: string;
  workMin: number;
  breakMin: number;
}

export const POMO_PRESETS: PomoPreset[] = [
  { id: '25-5', label: 'Classic 25 / 5', workMin: 25, breakMin: 5 },
  { id: '50-10', label: 'Deep 50 / 10', workMin: 50, breakMin: 10 },
  { id: '15-3', label: 'Sprint 15 / 3', workMin: 15, breakMin: 3 },
];

interface MixerContextValue {
  // Hydration
  isHydrated: boolean;

  // Playback & mix
  isPlaying: boolean;
  masterVol: number;
  mix: MixState;
  activeTracks: TrackMeta[];
  dominantAccent: string;
  togglePlay: () => Promise<void>;
  setTrackVolume: (id: TrackId, value: number) => void;
  setMasterVolume: (value: number) => void;
  applyMix: (nextMix: Partial<MixState>) => void;
  randomizeMix: () => void;
  clearMix: () => void;

  // Custom uploaded tracks
  customTracks: TrackMeta[];
  allTracks: TrackMeta[];
  addCustomTrack: (input: {
    sourceUri: string;
    ext: string;
    name: string;
    category: TrackCategory;
    accent: string;
  }) => Promise<TrackMeta | null>;
  deleteCustomTrack: (id: TrackId) => Promise<void>;

  // Presets
  allPresets: Preset[];
  customPresets: Preset[];
  activePreset: Preset | null;
  saveCustomPreset: (name: string) => Promise<void>;
  renameCustomPreset: (id: string, name: string) => Promise<void>;
  deleteCustomPreset: (id: string) => Promise<void>;
  exportPresetsJson: () => string;
  importPresetsJson: (raw: string) => Promise<{ ok: boolean; message: string }>;

  // Sleep Timer
  sleepSecondsLeft: number | null;
  sleepProgress: number;
  startSleepTimer: (minutes: number) => void;
  cancelSleepTimer: () => void;

  // Pomodoro Timer
  pomoPreset: PomoPreset;
  pomoPhase: 'work' | 'break';
  pomoRunning: boolean;
  pomoSecondsLeft: number;
  pomoProgress: number;
  completedSessions: number;
  selectPomoPreset: (preset: PomoPreset) => void;
  togglePomo: () => void;
  resetPomo: () => void;
  skipPomoPhase: () => void;

  // Preferences & Theme
  prefs: UserPrefs;
  theme: ThemePalette;
  updatePrefs: (patch: Partial<UserPrefs>) => Promise<void>;

  // Insights & Streaks
  insights: InsightsSummary;
  logSleepQuality: (rating: 1 | 2 | 3 | 4 | 5, dateKey?: string) => void;
  resetInsights: () => Promise<void>;
}

const MixerContext = createContext<MixerContextValue | null>(null);

export function MixerProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [masterVol, setMasterVolState] = useState(0.85);
  const [mix, setMix] = useState<MixState>(BUILT_IN_PRESETS[0].mix);
  const [customPresets, setCustomPresets] = useState<Preset[]>([]);
  const [storedCustoms, setStoredCustoms] = useState<StoredCustomTrack[]>([]);
  const [prefs, setPrefs] = useState<UserPrefs>(DEFAULT_PREFS);

  const customTracks = useMemo(
    () => storedCustoms.map(toCustomTrackMeta),
    [storedCustoms]
  );

  const localizedBuiltInTracks = useMemo(
    () => TRACKS.map((tr) => localizeTrack(tr, prefs.language)),
    [prefs.language]
  );

  const allTracks = useMemo(
    () => [...customTracks, ...localizedBuiltInTracks],
    [customTracks, localizedBuiltInTracks]
  );

  // Sleep timer state
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepTotalSec, setSleepTotalSec] = useState(0);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const fadeStartedRef = useRef(false);

  // Pomodoro state
  const [pomoPreset, setPomoPreset] = useState<PomoPreset>(POMO_PRESETS[0]);
  const [pomoPhase, setPomoPhase] = useState<'work' | 'break'>('work');
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoEndsAt, setPomoEndsAt] = useState<number | null>(null);
  const [pomoSecondsLeft, setPomoSecondsLeft] = useState(POMO_PRESETS[0].workMin * 60);
  const [completedSessions, setCompletedSessions] = useState(0);
  const pausedByPomoRef = useRef(false);

  // Insights state
  const [insightsData, setInsightsData] = useState<InsightsData>(EMPTY_INSIGHTS);

  // Live refs so callbacks remain referentially stable across renders
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const masterVolRef = useRef(masterVol);
  masterVolRef.current = masterVol;
  const mixRef = useRef(mix);
  mixRef.current = mix;
  const allTracksRef = useRef(allTracks);
  allTracksRef.current = allTracks;
  const customPresetsRef = useRef(customPresets);
  customPresetsRef.current = customPresets;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const pomoPresetRef = useRef(pomoPreset);
  pomoPresetRef.current = pomoPreset;
  const pomoPhaseRef = useRef(pomoPhase);
  pomoPhaseRef.current = pomoPhase;
  const pomoRunningRef = useRef(pomoRunning);
  pomoRunningRef.current = pomoRunning;
  const pomoSecondsLeftRef = useRef(pomoSecondsLeft);
  pomoSecondsLeftRef.current = pomoSecondsLeft;

  const theme = THEMES[prefs.theme];

  const localizedBuiltInPresets = useMemo(
    () => BUILT_IN_PRESETS.map((p) => localizePreset(p, localizedBuiltInTracks, prefs.language)),
    [localizedBuiltInTracks, prefs.language]
  );

  const allPresets = useMemo(
    () => [...localizedBuiltInPresets, ...customPresets],
    [localizedBuiltInPresets, customPresets]
  );

  const mutateTodayInsight = useCallback(
    (updater: (day: DailyInsight) => DailyInsight, dateKey = getLocalDateKey()) => {
      setInsightsData((prev) => {
        const existing = prev.days[dateKey] ?? createEmptyDay(dateKey);
        const updatedDays = {
          ...prev.days,
          [dateKey]: updater(existing),
        };
        const streak = computeCurrentStreak(updatedDays);
        const next: InsightsData = {
          days: updatedDays,
          bestStreak: Math.max(prev.bestStreak, streak),
        };
        saveInsights(next);
        return next;
      });
    },
    []
  );

  // Load saved insights on mount
  useEffect(() => {
    loadInsights().then(setInsightsData);
  }, []);

  // Track listening time & active tracks every 15 seconds while playing
  useEffect(() => {
    if (!isPlaying) return;

    const TICK_SEC = 15;
    const id = setInterval(() => {
      const currentMix = mixRef.current;
      const activeIds = (Object.keys(currentMix) as TrackId[]).filter(
        (trackId) => (currentMix[trackId] ?? 0) > 0.05
      );
      if (activeIds.length === 0) return;

      mutateTodayInsight((day) => {
        const nextTrackSeconds = { ...day.trackSeconds };
        for (const trackId of activeIds) {
          nextTrackSeconds[trackId] = (nextTrackSeconds[trackId] ?? 0) + TICK_SEC;
        }
        return {
          ...day,
          listenedSec: day.listenedSec + TICK_SEC,
          trackSeconds: nextTrackSeconds,
        };
      });
    }, TICK_SEC * 1000);

    return () => clearInterval(id);
  }, [isPlaying, mutateTodayInsight]);

  // Hydrate saved custom tracks, presets, preferences, and startup scene
  useEffect(() => {
    mixerEngine.init((externalPlaying) => {
      setIsPlaying(externalPlaying);
    });

    Promise.all([
      AsyncStorage.multiGet([PRESETS_STORAGE_KEY, PREFS_STORAGE_KEY]),
      loadCustomTracks(),
    ])
      .then(([entries, loadedCustomTracks]) => {
        if (loadedCustomTracks.length > 0) {
          loadedCustomTracks.forEach((item) =>
            mixerEngine.registerCustomTrack(toCustomTrackMeta(item))
          );
          setStoredCustoms(loadedCustomTracks);
        }

        const presetsRaw = entries[0]?.[1];
        const prefsRaw = entries[1]?.[1];

        let loadedCustom: Preset[] = [];
        if (presetsRaw) {
          try {
            const parsed = JSON.parse(presetsRaw) as Partial<Preset>[];
            loadedCustom = parsed.map((p) => ({
              id: p.id || String(Date.now()),
              name: p.name || 'Saved Mix',
              tag: p.tag || 'Custom Mix',
              category: 'custom',
              mix: normalizeMix(p.mix),
            }));
            customPresetsRef.current = loadedCustom;
            setCustomPresets(loadedCustom);
          } catch {}
        }

        if (prefsRaw) {
          try {
            const parsed = JSON.parse(prefsRaw) as Partial<UserPrefs>;
            const merged: UserPrefs = {
              ...DEFAULT_PREFS,
              ...parsed,
              theme: parsed.theme && THEMES[parsed.theme] ? parsed.theme : DEFAULT_PREFS.theme,
              language: isLanguagePreference(parsed.language) ? parsed.language : 'system',
            };
            prefsRef.current = merged;
            setPrefs(merged);
            mixerEngine.setMixWithOthers(merged.mixWithOthers);
            haptics.setEnabled(merged.hapticsEnabled !== false);

            const startup = [...BUILT_IN_PRESETS, ...loadedCustom].find(
              (p) => p.id === merged.startupPresetId
            );
            if (startup) {
              setMix(startup.mix);
              (Object.keys(startup.mix) as TrackId[]).forEach((id) =>
                mixerEngine.setTrackVolume(id, startup.mix[id])
              );
            }
          } catch {}
        }
      })
      .finally(() => {
        setIsHydrated(true);
      });

    return () => {
      mixerEngine.release();
    };
  }, []);

  // Sleep timer wall-clock loop
  useEffect(() => {
    if (!sleepEndsAt) {
      setSleepSecondsLeft(null);
      fadeStartedRef.current = false;
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 1000));
      setSleepSecondsLeft(remaining);

      if (
        remaining <= prefsRef.current.fadeOutSec &&
        remaining > 0 &&
        isPlayingRef.current &&
        !fadeStartedRef.current
      ) {
        fadeStartedRef.current = true;
        const loggedMin = Math.max(1, Math.round(sleepTotalSec / 60));
        mixerEngine.fadeOutAndPause(remaining * 1000, () => {
          mutateTodayInsight((day) => ({
            ...day,
            sleepSessions: day.sleepSessions + 1,
            sleepDurationMin: day.sleepDurationMin + loggedMin,
          }));
          setIsPlaying(false);
          setSleepEndsAt(null);
        });
      } else if (remaining === 0) {
        const loggedMin = Math.max(1, Math.round(sleepTotalSec / 60));
        mutateTodayInsight((day) => ({
          ...day,
          sleepSessions: day.sleepSessions + 1,
          sleepDurationMin: day.sleepDurationMin + loggedMin,
        }));
        mixerEngine.pause(true);
        setIsPlaying(false);
        setSleepEndsAt(null);
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sleepEndsAt, sleepTotalSec, mutateTodayInsight]);

  // Helper to apply break audio behavior
  const applyBreakTransition = useCallback((enteringBreak: boolean) => {
    if (enteringBreak) {
      if (prefsRef.current.breakBehavior === 'duck') {
        mixerEngine.setDucked(true);
      } else if (prefsRef.current.breakBehavior === 'pause' && isPlayingRef.current) {
        pausedByPomoRef.current = true;
        mixerEngine.pause(false);
        setIsPlaying(false);
      }
    } else {
      mixerEngine.setDucked(false);
      if (pausedByPomoRef.current) {
        pausedByPomoRef.current = false;
        mixerEngine.play(true).then(() => setIsPlaying(true));
      }
    }
  }, []);

  // Pomodoro wall-clock loop
  useEffect(() => {
    if (!pomoRunning || !pomoEndsAt) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((pomoEndsAt - Date.now()) / 1000));
      setPomoSecondsLeft(remaining);

      if (remaining === 0) {
        const curPhase = pomoPhaseRef.current;
        const curPreset = pomoPresetRef.current;
        const nextPhase = curPhase === 'work' ? 'break' : 'work';
        if (curPhase === 'work') {
          setCompletedSessions((c) => c + 1);
          mutateTodayInsight((day) => ({
            ...day,
            focusSessions: day.focusSessions + 1,
            focusMinutes: day.focusMinutes + curPreset.workMin,
          }));
        }
        applyBreakTransition(nextPhase === 'break');
        const nextSec = (nextPhase === 'work' ? curPreset.workMin : curPreset.breakMin) * 60;
        setPomoPhase(nextPhase);
        setPomoSecondsLeft(nextSec);
        setPomoEndsAt(Date.now() + nextSec * 1000);
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [pomoRunning, pomoEndsAt, applyBreakTransition, mutateTodayInsight]);

  const togglePlay = useCallback(async () => {
    if (isPlayingRef.current) {
      pausedByPomoRef.current = false;
      mixerEngine.pause(false);
      setIsPlaying(false);
    } else {
      const curMix = mixRef.current;
      allTracksRef.current.forEach((t) => mixerEngine.setTrackVolume(t.id, curMix[t.id] ?? 0));
      mixerEngine.setMasterVolume(masterVolRef.current);
      await mixerEngine.play(true);
      setIsPlaying(true);
    }
  }, []);

  const setTrackVolume = useCallback((id: TrackId, value: number) => {
    setMix((prev) => ({ ...prev, [id]: value }));
    mixerEngine.setTrackVolume(id, value);
  }, []);

  const setMasterVolume = useCallback((value: number) => {
    setMasterVolState(value);
    mixerEngine.setMasterVolume(value);
  }, []);

  const addCustomTrack = useCallback(
    async (input: {
      sourceUri: string;
      ext: string;
      name: string;
      category: TrackCategory;
      accent: string;
    }) => {
      const nextList = await saveNewCustomTrack(input);
      const created = nextList[0];
      if (created) {
        const meta = toCustomTrackMeta(created);
        mixerEngine.registerCustomTrack(meta);
        setMix((prev) => ({ ...prev, [created.id]: 0.55 }));
        mixerEngine.setTrackVolume(created.id, 0.55);
        setStoredCustoms(nextList);
        return meta;
      }
      setStoredCustoms(nextList);
      return null;
    },
    []
  );

  const deleteCustomTrack = useCallback(async (id: TrackId) => {
    setMix((prev) => {
      const next = { ...prev };
      delete (next as Record<string, number>)[id];
      return next;
    });
    mixerEngine.unregisterCustomTrack(id);
    const nextList = await removeCustomTrack(id);
    setStoredCustoms(nextList);
  }, []);

  const applyMix = useCallback((nextMix: Partial<MixState>) => {
    const full = normalizeMix(nextMix);
    setMix(full);
    mixerEngine.transitionToMix(full, 400);
  }, []);

  const randomizeMix = useCallback(() => {
    const isSupporter = Boolean(prefsRef.current.supporterTier);
    const ids = TRACKS.filter((t) => !t.supporterOnly || isSupporter).map((t) => t.id);
    const count = 2 + Math.floor(Math.random() * 3);
    const chosen = new Set([...ids].sort(() => Math.random() - 0.5).slice(0, count));
    const next: MixState = { ...EMPTY_MIX };
    ids.forEach((id) => {
      next[id] = chosen.has(id) ? Number((0.2 + Math.random() * 0.55).toFixed(2)) : 0;
    });
    applyMix(next);
  }, [applyMix]);

  const clearMix = useCallback(() => applyMix(EMPTY_MIX), [applyMix]);

  const persistPresets = useCallback(async (next: Preset[]) => {
    customPresetsRef.current = next;
    setCustomPresets(next);
    await AsyncStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const saveCustomPreset = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const curMix = mixRef.current;
      const activeNames = allTracksRef.current
        .filter((t) => (curMix[t.id] ?? 0) > 0.05)
        .slice(0, 2)
        .map((t) => t.name.split(' ')[0])
        .join(' + ');

      await persistPresets([
        ...customPresetsRef.current,
        {
          id: String(Date.now()),
          name: trimmed,
          tag: activeNames || 'Custom Mix',
          category: 'custom',
          mix: normalizeMix(curMix),
        },
      ]);
    },
    [persistPresets]
  );

  const renameCustomPreset = useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      await persistPresets(
        customPresetsRef.current.map((p) => (p.id === id ? { ...p, name: trimmed } : p))
      );
    },
    [persistPresets]
  );

  const deleteCustomPreset = useCallback(
    async (id: string) => {
      await persistPresets(customPresetsRef.current.filter((p) => p.id !== id));
    },
    [persistPresets]
  );

  const exportPresetsJson = useCallback(
    () => JSON.stringify(customPresetsRef.current, null, 2),
    []
  );

  const importPresetsJson = useCallback(
    async (raw: string) => {
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          return { ok: false, message: 'JSON must be an array of presets.' };
        }
        const imported: Preset[] = parsed
          .filter((item) => item && typeof item.name === 'string' && item.mix)
          .map((item, idx) => ({
            id: `${Date.now()}-${idx}`,
            name: item.name.trim() || 'Imported Mix',
            tag: typeof item.tag === 'string' ? item.tag : 'Imported',
            category: 'custom',
            mix: normalizeMix(item.mix),
          }));

        if (imported.length === 0) {
          return { ok: false, message: 'No valid presets found in JSON.' };
        }

        await persistPresets([...customPresetsRef.current, ...imported]);
        return { ok: true, message: `Imported ${imported.length} custom scene(s).` };
      } catch {
        return { ok: false, message: 'Invalid JSON format.' };
      }
    },
    [persistPresets]
  );

  const startSleepTimer = useCallback((minutes: number) => {
    mixerEngine.cancelFade();
    fadeStartedRef.current = false;
    setSleepTotalSec(minutes * 60);
    setSleepEndsAt(Date.now() + minutes * 60 * 1000);
  }, []);

  const cancelSleepTimer = useCallback(() => {
    mixerEngine.cancelFade();
    setSleepEndsAt(null);
    setSleepTotalSec(0);
  }, []);

  const selectPomoPreset = useCallback((preset: PomoPreset) => {
    mixerEngine.setDucked(false);
    pausedByPomoRef.current = false;
    setPomoPreset(preset);
    setPomoPhase('work');
    setPomoRunning(false);
    setPomoEndsAt(null);
    setPomoSecondsLeft(preset.workMin * 60);
  }, []);

  const togglePomo = useCallback(() => {
    if (pomoRunningRef.current) {
      setPomoRunning(false);
      setPomoEndsAt(null);
    } else {
      setPomoEndsAt(Date.now() + pomoSecondsLeftRef.current * 1000);
      setPomoRunning(true);
    }
  }, []);

  const resetPomo = useCallback(() => {
    mixerEngine.setDucked(false);
    pausedByPomoRef.current = false;

    const curPreset = pomoPresetRef.current;
    const alreadyAtWorkStart =
      !pomoRunningRef.current &&
      pomoPhaseRef.current === 'work' &&
      pomoSecondsLeftRef.current === curPreset.workMin * 60;

    if (alreadyAtWorkStart) {
      setPomoPreset(POMO_PRESETS[0]);
      setPomoSecondsLeft(POMO_PRESETS[0].workMin * 60);
      setCompletedSessions(0);
    } else {
      setPomoRunning(false);
      setPomoEndsAt(null);
      setPomoPhase('work');
      setPomoSecondsLeft(curPreset.workMin * 60);
    }
  }, []);

  const skipPomoPhase = useCallback(() => {
    const curPreset = pomoPresetRef.current;
    const nextPhase = pomoPhaseRef.current === 'work' ? 'break' : 'work';
    applyBreakTransition(nextPhase === 'break');
    const nextSec = (nextPhase === 'work' ? curPreset.workMin : curPreset.breakMin) * 60;
    setPomoPhase(nextPhase);
    setPomoSecondsLeft(nextSec);
    if (pomoRunningRef.current) {
      setPomoEndsAt(Date.now() + nextSec * 1000);
    }
  }, [applyBreakTransition]);

  const updatePrefs = useCallback(async (patch: Partial<UserPrefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    if (typeof patch.mixWithOthers === 'boolean') {
      await mixerEngine.setMixWithOthers(patch.mixWithOthers);
    }
    if (typeof patch.hapticsEnabled === 'boolean') {
      haptics.setEnabled(patch.hapticsEnabled);
    }
    await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const logSleepQuality = useCallback(
    (rating: 1 | 2 | 3 | 4 | 5, dateKey = getLocalDateKey()) => {
      mutateTodayInsight((day) => ({ ...day, sleepQuality: rating }), dateKey);
    },
    [mutateTodayInsight]
  );

  const resetInsights = useCallback(async () => {
    setInsightsData(EMPTY_INSIGHTS);
    await saveInsights(EMPTY_INSIGHTS);
  }, []);

  const insights = useMemo(() => buildInsightsSummary(insightsData), [insightsData]);

  const activePreset = useMemo(
    () => allPresets.find((p) => mixesMatch(p.mix, mix)) ?? null,
    [allPresets, mix]
  );

  const activeTracks = useMemo(
    () => allTracks.filter((t) => (mix[t.id] ?? 0) > 0.01),
    [allTracks, mix]
  );

  // Sync active scene title to the notification / lock-screen controls
  useEffect(() => {
    const title =
      activePreset?.name ??
      (activeTracks.length === 1 ? activeTracks[0].name : 'Custom Mix');
    mixerEngine.setNowPlayingTitle(title);
  }, [activePreset, activeTracks]);

  const dominantAccent = theme.accent;

  const sleepProgress =
    sleepSecondsLeft !== null && sleepTotalSec > 0
      ? Math.max(0, sleepSecondsLeft / sleepTotalSec)
      : 0;

  const pomoTotalSec = (pomoPhase === 'work' ? pomoPreset.workMin : pomoPreset.breakMin) * 60;
  const pomoProgress = pomoTotalSec > 0 ? Math.max(0, pomoSecondsLeft / pomoTotalSec) : 0;

  const contextValue = useMemo<MixerContextValue>(
    () => ({
      isHydrated,
      isPlaying,
      masterVol,
      mix,
      activeTracks,
      dominantAccent,
      togglePlay,
      setTrackVolume,
      setMasterVolume,
      applyMix,
      randomizeMix,
      clearMix,
      customTracks,
      allTracks,
      addCustomTrack,
      deleteCustomTrack,
      allPresets,
      customPresets,
      activePreset,
      saveCustomPreset,
      renameCustomPreset,
      deleteCustomPreset,
      exportPresetsJson,
      importPresetsJson,
      sleepSecondsLeft,
      sleepProgress,
      startSleepTimer,
      cancelSleepTimer,
      pomoPreset,
      pomoPhase,
      pomoRunning,
      pomoSecondsLeft,
      pomoProgress,
      completedSessions,
      selectPomoPreset,
      togglePomo,
      resetPomo,
      skipPomoPhase,
      prefs,
      theme,
      updatePrefs,
      insights,
      logSleepQuality,
      resetInsights,
    }),
    [
      isHydrated,
      isPlaying,
      masterVol,
      mix,
      activeTracks,
      dominantAccent,
      togglePlay,
      setTrackVolume,
      setMasterVolume,
      applyMix,
      randomizeMix,
      clearMix,
      customTracks,
      allTracks,
      addCustomTrack,
      deleteCustomTrack,
      allPresets,
      customPresets,
      activePreset,
      saveCustomPreset,
      renameCustomPreset,
      deleteCustomPreset,
      exportPresetsJson,
      importPresetsJson,
      sleepSecondsLeft,
      sleepProgress,
      startSleepTimer,
      cancelSleepTimer,
      pomoPreset,
      pomoPhase,
      pomoRunning,
      pomoSecondsLeft,
      pomoProgress,
      completedSessions,
      selectPomoPreset,
      togglePomo,
      resetPomo,
      skipPomoPhase,
      prefs,
      theme,
      updatePrefs,
      insights,
      logSleepQuality,
      resetInsights,
    ]
  );

  return <MixerContext.Provider value={contextValue}>{children}</MixerContext.Provider>;
}

export function useMixer() {
  const ctx = useContext(MixerContext);
  if (!ctx) throw new Error('useMixer must be used within MixerProvider');
  return ctx;
}