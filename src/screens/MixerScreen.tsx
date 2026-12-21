import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  Columns3,
  Crown,
  LayoutGrid,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Square,
  Star,
  Trash2,
  Undo2,
  Upload,
  Waves,
  X,
} from 'lucide-react-native';
import {
  EMPTY_MIX,
  mixerEngine,
  TRACKS,
  type TrackCategory,
  type TrackId,
  type TrackMeta,
} from '../audio/mixerEngine';
import { FONTS, renderTrackIcon, type MixState } from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import {
  EqualizerBars,
  TactileFader,
  VerticalTactileFader,
} from '../components/TactileFader';
import { NebulaLogo } from '../components/NebulaLogo';
import { AppText } from '../components/AppText';
import { haptics } from '../utils/haptics';
import {
  CUSTOM_ACCENT_SWATCHES,
  formatFilenameToTitle,
  loadCustomTracks,
  pickAudioFile,
  removeCustomTrack,
  saveNewCustomTrack,
  toCustomTrackMeta,
  type StoredCustomTrack,
} from '../utils/customTracks';

type ViewMode = 'bento' | 'pillars';
type LayerFilter = 'all' | 'active' | 'favorites' | 'custom' | 'ambient' | 'asmr';
type AsmrSubFilter = 'all' | 'mouth' | 'tingles' | 'cozy' | 'uploads';

const AUDIO_THROTTLE_MS = 50;
const DRAG_SENSITIVITY_RATIO = 0.55;
const NOOP = () => {};

const FAVORITES_STORAGE_KEY = 'nebula_favorite_tracks_v1';
const BREATHE_STORAGE_KEY = 'nebula_breathe_mode_v1';

const ASMR_MOUTH_IDS = new Set<TrackId>([
  'asmr_mouth_sounds',
  'asmr_ear_licking',
  'asmr_kisses',
  'asmr_tongue_click',
  'asmr_lip_smack',
  'asmr_ear_blowing',
  'asmr_slow_licking',
  'asmr_wet_kisses',
  'asmr_cheek_kisses',
  'asmr_inaudible_whisper',
  'asmr_wet_mouth',
  'asmr_soft_breathing',
  'asmr_ear_massage',
  'asmr_whisper_wind',
]);

const ASMR_COZY_IDS = new Set<TrackId>([
  'asmr_keyboard',
  'asmr_pencil',
  'asmr_purr',
  'asmr_page_turn',
  'asmr_rain_glass',
  'asmr_clock_tick',
  'asmr_vinyl_crackle',
  'asmr_chalk',
  'asmr_fabric_rub',
  'asmr_typewriter',
]);

function getAsmrSubGroup(track: TrackMeta): Exclude<AsmrSubFilter, 'all'> {
  if (track.isCustom) return 'uploads';
  if (ASMR_MOUTH_IDS.has(track.id)) return 'mouth';
  if (ASMR_COZY_IDS.has(track.id)) return 'cozy';
  return 'tingles';
}

function renderAnyTrackIcon(track: TrackMeta, color: string, size: number) {
  if (track.isCustom) {
    return <Music size={size} color={color} strokeWidth={2} />;
  }
  return renderTrackIcon(track.id, color, size);
}

// Inject GPU-composited keyframes once on Web so orbital motion runs off the JS thread
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'nebula-orb-keyframes';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      @keyframes nebulaOrbDrift {
        0%   { transform: translate3d(0px, 0px, 0) scale(0.96); }
        50%  { transform: translate3d(-24px, 18px, 0) scale(1.08); }
        100% { transform: translate3d(0px, 0px, 0) scale(0.96); }
      }
    `;
    document.head.appendChild(style);
  }
}

/** Smart-home style 2-column Bento sound card: tap to toggle, long-press to Solo, drag left/right to scrub volume */
const BentoSoundTile = React.memo(function BentoSoundTile({
  track,
  volume,
  isPlaying,
  isSoloed,
  isFavorite,
  isPreviewing,
  locked,
  cardBg,
  width,
  onVolumeChange,
  onToggleSolo,
  onToggleFavorite,
  onPreviewToggle,
  onLockedPress,
  onDeleteCustom,
  onDragStateChange,
}: {
  track: TrackMeta;
  volume: number;
  isPlaying: boolean;
  isSoloed: boolean;
  isFavorite: boolean;
  isPreviewing: boolean;
  locked: boolean;
  cardBg: string;
  width: number;
  onVolumeChange: (id: TrackId, v: number) => void;
  onToggleSolo: (id: TrackId) => void;
  onToggleFavorite: (id: TrackId) => void;
  onPreviewToggle: (id: TrackId) => void;
  onLockedPress: () => void;
  onDeleteCustom?: (track: TrackMeta) => void;
  onDragStateChange: (dragging: boolean) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [draftVol, setDraftVol] = useState<number | null>(null);

  const displayVol = draftVol ?? volume;
  const lastNonZeroRef = useRef(0.55);
  if (displayVol > 0.05) lastNonZeroRef.current = displayVol;
  const active = !locked && displayVol > 0.01;

  const trackIdRef = useRef(track.id);
  trackIdRef.current = track.id;
  const volumeRef = useRef(displayVol);
  volumeRef.current = displayVol;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const widthRef = useRef(width);
  widthRef.current = width;
  const onVolumeChangeRef = useRef(onVolumeChange);
  onVolumeChangeRef.current = onVolumeChange;
  const onDragStateChangeRef = useRef(onDragStateChange);
  onDragStateChangeRef.current = onDragStateChange;

  const startVolRef = useRef(displayVol);
  const originDxRef = useRef(0);
  const latestVolRef = useRef(displayVol);
  const lastAudioTsRef = useRef(0);
  const lastHapticStepRef = useRef(Math.round(displayVol * 20));
  const rafRef = useRef<number | null>(null);
  const wasDraggingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const finishDrag = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsDragging(false);
    setDraftVol(null);
    onDragStateChangeRef.current(false);
    onVolumeChangeRef.current(trackIdRef.current, latestVolRef.current);
    setTimeout(() => {
      wasDraggingRef.current = false;
    }, 80);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponderCapture: (_evt, gs) =>
        !lockedRef.current &&
        Math.abs(gs.dx) > 5 &&
        Math.abs(gs.dx) > Math.abs(gs.dy) * 1.15,
      onMoveShouldSetPanResponder: (_evt, gs) =>
        !lockedRef.current &&
        Math.abs(gs.dx) > 5 &&
        Math.abs(gs.dx) > Math.abs(gs.dy) * 1.15,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_evt, gs) => {
        wasDraggingRef.current = true;
        originDxRef.current = gs.dx;
        startVolRef.current = volumeRef.current;
        latestVolRef.current = volumeRef.current;
        lastAudioTsRef.current = 0;
        lastHapticStepRef.current = Math.round(volumeRef.current * 20);
        setIsDragging(true);
        setDraftVol(volumeRef.current);
        onDragStateChangeRef.current(true);
        haptics.tick();
      },
      onPanResponderMove: (_evt, gs) => {
        const travel = Math.max(68, widthRef.current * DRAG_SENSITIVITY_RATIO);
        const deltaX = gs.dx - originDxRef.current;
        let next = Math.max(0, Math.min(1, startVolRef.current + deltaX / travel));

        if (next < 0.02) next = 0;
        else if (next > 0.98) next = 1;
        else next = Math.round(next * 100) / 100;

        if (next === latestVolRef.current) return;
        latestVolRef.current = next;

        if (rafRef.current === null) {
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            setDraftVol(latestVolRef.current);
          });
        }

        const step = Math.round(next * 20);
        if (step !== lastHapticStepRef.current) {
          lastHapticStepRef.current = step;
          if (step === 0 || step === 20) haptics.light();
          else haptics.tick();
        }

        const now = Date.now();
        if (now - lastAudioTsRef.current >= AUDIO_THROTTLE_MS) {
          lastAudioTsRef.current = now;
          const liveVol = next === 0 && startVolRef.current > 0 ? 0.006 : next;
          mixerEngine.setTrackVolume(trackIdRef.current, liveVol);
        }
      },
      onPanResponderRelease: finishDrag,
      onPanResponderTerminate: finishDrag,
    })
  ).current;

  const handleCardPress = () => {
    if (wasDraggingRef.current) return;
    if (locked) {
      haptics.tick();
      onLockedPress();
      return;
    }
    haptics.light();
    onVolumeChange(track.id, active ? 0 : lastNonZeroRef.current);
  };

  const handleCardLongPress = () => {
    if (wasDraggingRef.current) return;
    if (locked) {
      onPreviewToggle(track.id);
      return;
    }
    haptics.medium();
    onToggleSolo(track.id);
  };

  return (
    <View
      {...panResponder.panHandlers}
      style={[
        styles.bentoCard,
        {
          width,
          backgroundColor: cardBg,
          borderColor: locked
            ? isPreviewing
              ? track.accent
              : 'rgba(250,204,21,0.18)'
            : isDragging || isSoloed
              ? track.accent
              : active
                ? `${track.accent}44`
                : 'rgba(255,255,255,0.06)',
          opacity: locked && !isPreviewing ? 0.82 : 1,
          transform: [{ scale: isDragging ? 1.015 : 1 }],
        },
        Platform.OS === 'web' &&
          !locked &&
          ({ cursor: isDragging ? 'grabbing' : 'ew-resize' } as object),
      ]}
    >
      {active && (
        <View
          pointerEvents="none"
          style={[
            styles.bentoGlowFill,
            {
              width: `${Math.round(displayVol * 100)}%`,
              backgroundColor: isDragging ? `${track.accent}1A` : `${track.accent}0E`,
            },
          ]}
        />
      )}

      <Pressable
        onPress={handleCardPress}
        onLongPress={handleCardLongPress}
        delayLongPress={360}
        style={({ pressed }) => [
          styles.bentoTop,
          pressed && !isDragging && { opacity: 0.82 },
        ]}
        accessibilityLabel={
          locked
            ? `${track.name}. Locked Supporter ASMR track.`
            : `${track.name}. Tap to toggle, drag left or right to adjust volume, long press to solo.`
        }
      >
        <View
          style={[
            styles.circularIconBadge,
            {
              backgroundColor: locked
                ? isPreviewing
                  ? `${track.accent}24`
                  : 'rgba(250,204,21,0.1)'
                : active
                  ? `${track.accent}24`
                  : 'rgba(255,255,255,0.05)',
              borderColor: locked
                ? isPreviewing
                  ? `${track.accent}66`
                  : 'rgba(250,204,21,0.28)'
                : active
                  ? `${track.accent}55`
                  : 'rgba(255,255,255,0.07)',
            },
          ]}
        >
          {renderAnyTrackIcon(
            track,
            locked
              ? isPreviewing
                ? track.accent
                : '#a1a1aa'
              : active
                ? track.accent
                : '#71717a',
            18
          )}
        </View>

        {locked ? (
          isPreviewing ? (
            <View style={styles.bentoPctCluster}>
              <EqualizerBars active color={track.accent} />
              <AppText variant="eyebrow" weight="extraBold" color={track.accent} style={styles.lockCap}>
                5S
              </AppText>
            </View>
          ) : (
            <View style={styles.lockPill}>
              <Lock size={10} color="#FACC15" />
              <AppText variant="eyebrow" weight="extraBold" color="#FACC15" style={styles.lockCap}>
                ASMR
              </AppText>
            </View>
          )
        ) : isSoloed ? (
          <AppText
            variant="eyebrow"
            weight="extraBold"
            color={track.accent}
            style={styles.statusCaps}
          >
            SOLO
          </AppText>
        ) : (
          <View style={styles.bentoPctCluster}>
            {active && isPlaying && <EqualizerBars active color={track.accent} />}
            <AppText
              variant="numeric"
              color={active ? '#ffffff' : '#52525b'}
              style={styles.bentoPct}
            >
              {active ? `${Math.round(displayVol * 100)}%` : 'OFF'}
            </AppText>
          </View>
        )}
      </Pressable>

      {/* Title + Favorite Star (+ Delete on custom uploads) */}
      <View style={styles.bentoTitleRow}>
        <Pressable
          onPress={handleCardPress}
          onLongPress={handleCardLongPress}
          delayLongPress={360}
          style={{ flex: 1 }}
        >
          <AppText
            variant="h3"
            color={active || isPreviewing ? '#f4f4f5' : '#a1a1aa'}
            numberOfLines={1}
          >
            {track.name}
          </AppText>
        </Pressable>

        {track.isCustom && onDeleteCustom && (
          <Pressable
            onPress={() => {
              haptics.tick();
              onDeleteCustom(track);
            }}
            hitSlop={8}
            style={styles.starBtn}
            accessibilityLabel={`Delete ${track.name}`}
          >
            <Trash2 size={13} color="#71717a" />
          </Pressable>
        )}

        <Pressable
          onPress={() => {
            haptics.tick();
            onToggleFavorite(track.id);
          }}
          hitSlop={8}
          style={styles.starBtn}
          accessibilityLabel={
            isFavorite ? `Remove ${track.name} from favorites` : `Pin ${track.name} to favorites`
          }
        >
          <Star
            size={14}
            color={isFavorite ? '#FACC15' : '#52525b'}
            fill={isFavorite ? '#FACC15' : 'transparent'}
          />
        </Pressable>
      </View>

      {locked ? (
        <Pressable
          onPress={() => {
            haptics.light();
            onPreviewToggle(track.id);
          }}
          style={({ pressed }) => [
            styles.lockedBar,
            isPreviewing && {
              backgroundColor: `${track.accent}22`,
              borderColor: `${track.accent}66`,
            },
            pressed && { opacity: 0.8 },
          ]}
          accessibilityLabel={
            isPreviewing ? `Stop previewing ${track.name}` : `Preview ${track.name} for 5 seconds`
          }
        >
          {isPreviewing ? (
            <>
              <Square size={10} color={track.accent} fill={track.accent} />
              <AppText variant="caption" weight="bold" color={track.accent} style={{ fontSize: 10 }}>
                Stop Preview
              </AppText>
            </>
          ) : (
            <>
              <Play size={10} color="#FACC15" fill="#FACC15" />
              <AppText variant="caption" weight="bold" color="#FACC15" style={{ fontSize: 10 }}>
                Preview 5s
              </AppText>
            </>
          )}
        </Pressable>
      ) : (
        <View pointerEvents="none">
          <TactileFader
            value={displayVol}
            accent={track.accent}
            height={28}
            onChange={NOOP}
            accessibilityLabel={`${track.name} volume`}
          />
        </View>
      )}
    </View>
  );
});

/** Vertical capsule fader column */
const VerticalPillarColumn = React.memo(function VerticalPillarColumn({
  track,
  volume,
  isPlaying,
  isPreviewing,
  locked,
  width,
  onVolumeChange,
  onPreviewToggle,
  onDragStateChange,
}: {
  track: TrackMeta;
  volume: number;
  isPlaying: boolean;
  isPreviewing: boolean;
  locked: boolean;
  width: number;
  onVolumeChange: (id: TrackId, v: number) => void;
  onPreviewToggle: (id: TrackId) => void;
  onDragStateChange: (dragging: boolean) => void;
}) {
  const lastNonZeroRef = useRef(0.55);
  if (volume > 0.05) lastNonZeroRef.current = volume;
  const active = !locked && volume > 0.01;

  const handleChange = useCallback(
    (v: number) => onVolumeChange(track.id, v),
    [onVolumeChange, track.id]
  );

  return (
    <View style={[styles.pillarCol, { width, opacity: locked && !isPreviewing ? 0.72 : 1 }]}>
      {locked ? (
        <Pressable
          onPress={() => {
            haptics.light();
            onPreviewToggle(track.id);
          }}
          style={[
            styles.lockedPillarBox,
            isPreviewing && {
              borderColor: `${track.accent}88`,
              backgroundColor: `${track.accent}1A`,
            },
          ]}
        >
          {isPreviewing ? (
            <>
              <EqualizerBars active color={track.accent} />
              <AppText variant="eyebrow" color={track.accent} style={{ fontSize: 9 }}>
                STOP
              </AppText>
            </>
          ) : (
            <>
              <Lock size={16} color="#FACC15" />
              <AppText variant="eyebrow" color="#FACC15" style={{ fontSize: 9 }}>
                5S TRY
              </AppText>
            </>
          )}
        </Pressable>
      ) : (
        <VerticalTactileFader
          value={volume}
          accent={track.accent}
          height={152}
          onChange={handleChange}
          onDragStateChange={onDragStateChange}
          accessibilityLabel={`${track.name} vertical volume`}
        />
      )}

      <Pressable
        onPress={() => {
          if (locked) {
            haptics.tick();
            onPreviewToggle(track.id);
            return;
          }
          haptics.light();
          onVolumeChange(track.id, active ? 0 : lastNonZeroRef.current);
        }}
        style={styles.pillarFooter}
      >
        <View style={styles.pillarLabelRow}>
          {renderAnyTrackIcon(track, locked ? '#71717a' : active ? track.accent : '#71717a', 13)}
          <AppText
            variant="eyebrow"
            color={active ? '#f4f4f5' : '#71717a'}
            style={styles.pillarName}
            numberOfLines={1}
          >
            {track.name.split(' ')[0]}
          </AppText>
        </View>
        {active && isPlaying && (
          <View style={[styles.pillarLiveDot, { backgroundColor: track.accent }]} />
        )}
      </Pressable>
    </View>
  );
});

export function MixerScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const {
    isPlaying,
    mix,
    allPresets,
    activePreset,
    dominantAccent,
    prefs,
    theme,
    togglePlay,
    setTrackVolume,
    applyMix,
    randomizeMix,
    clearMix,
    saveCustomPreset,
  } = useMixer();

  const [viewMode, setViewMode] = useState<ViewMode>('bento');
  const [layerFilter, setLayerFilter] = useState<LayerFilter>('all');
  const [asmrSubFilter, setAsmrSubFilter] = useState<AsmrSubFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<TrackId[]>([]);
  const [breatheEnabled, setBreatheEnabled] = useState(() => mixerEngine.getBreatheMode());
  const [previewingId, setPreviewingId] = useState<TrackId | null>(null);

  // User-uploaded custom sounds
  const [storedCustoms, setStoredCustoms] = useState<StoredCustomTrack[]>([]);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pickedFile, setPickedFile] = useState<{ uri: string; name: string; ext: string } | null>(
    null
  );
  const [uploadName, setUploadName] = useState('');
  const [uploadCategory, setUploadCategory] = useState<TrackCategory>('asmr');
  const [uploadAccent, setUploadAccent] = useState<string>(CUSTOM_ACCENT_SWATCHES[0]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [showSave, setShowSave] = useState(false);
  const [sceneName, setSceneName] = useState('');
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [unlockBanner, setUnlockBanner] = useState(false);

  const [undoMix, setUndoMix] = useState<MixState | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [soloTrackId, setSoloTrackId] = useState<TrackId | null>(null);
  const preSoloMixRef = useRef<MixState | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const mixRef = useRef(mix);
  mixRef.current = mix;
  const soloTrackIdRef = useRef(soloTrackId);
  soloTrackIdRef.current = soloTrackId;
  const previewingIdRef = useRef(previewingId);
  previewingIdRef.current = previewingId;

  const isSupporter = Boolean(prefs.supporterTier);

  const showQuickToast = useCallback((msg: string) => {
    setStatusToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setStatusToast(null), 2200);
  }, []);

  // Hydrate persisted Favorites, Breathe Mode & Custom Uploaded Sounds
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [rawFavs, rawBreathe, loadedCustoms] = await Promise.all([
          AsyncStorage.getItem(FAVORITES_STORAGE_KEY),
          AsyncStorage.getItem(BREATHE_STORAGE_KEY),
          loadCustomTracks(),
        ]);
        if (!mounted) return;
        if (rawFavs) {
          const parsed = JSON.parse(rawFavs);
          if (Array.isArray(parsed)) setFavoriteIds(parsed as TrackId[]);
        }
        if (rawBreathe === '1') {
          setBreatheEnabled(true);
          mixerEngine.setBreatheMode(true);
        }
        if (loadedCustoms.length > 0) {
          loadedCustoms.forEach((item) => mixerEngine.registerCustomTrack(toCustomTrackMeta(item)));
          setStoredCustoms(loadedCustoms);
        }
      } catch {
        // Ignore storage errors
      }
    })();

    return () => {
      mounted = false;
      mixerEngine.stopPreview();
    };
  }, []);

  const customTracks = useMemo(
    () => storedCustoms.map(toCustomTrackMeta),
    [storedCustoms]
  );

  const allTracks = useMemo(
    () => [...customTracks, ...TRACKS],
    [customTracks]
  );

  const activeTracks = useMemo(
    () => allTracks.filter((t) => (mix[t.id] ?? 0) > 0.01),
    [allTracks, mix]
  );

  const favoriteSet = useMemo(() => new Set<TrackId>(favoriteIds), [favoriteIds]);

  const ambientCount = useMemo(
    () => allTracks.filter((t) => t.category === 'ambient').length,
    [allTracks]
  );
  const asmrCount = useMemo(
    () => allTracks.filter((t) => t.category === 'asmr').length,
    [allTracks]
  );

  const asmrSubCounts = useMemo(() => {
    const counts = { mouth: 0, tingles: 0, cozy: 0, uploads: 0 };
    allTracks.forEach((t) => {
      if (t.category === 'asmr') counts[getAsmrSubGroup(t)] += 1;
    });
    return counts;
  }, [allTracks]);

  const visibleTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = allTracks;

    if (layerFilter === 'active') {
      list = list.filter((t) => (mix[t.id] ?? 0) > 0.01);
    } else if (layerFilter === 'favorites') {
      list = list.filter((t) => favoriteSet.has(t.id));
    } else if (layerFilter === 'custom') {
      list = list.filter((t) => Boolean(t.isCustom));
    } else if (layerFilter === 'ambient') {
      list = list.filter((t) => t.category === 'ambient');
    } else if (layerFilter === 'asmr') {
      list = list.filter((t) => t.category === 'asmr');
      if (asmrSubFilter !== 'all') {
        list = list.filter((t) => getAsmrSubGroup(t) === asmrSubFilter);
      }
    }

    if (q) {
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.subtitle.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q)
      );
    }

    // Pin favorites to the top of any view
    if (favoriteSet.size > 0 && layerFilter !== 'favorites') {
      const favs: TrackMeta[] = [];
      const rest: TrackMeta[] = [];
      for (const t of list) {
        if (favoriteSet.has(t.id)) favs.push(t);
        else rest.push(t);
      }
      return [...favs, ...rest];
    }

    return list;
  }, [allTracks, layerFilter, asmrSubFilter, searchQuery, mix, favoriteSet]);

  const maxContentWidth = 760;
  const innerWidth = Math.min(width, maxContentWidth) - 40;
  const bentoCols = width >= 660 ? 4 : 2;
  const bentoGap = 12;
  const bentoTileWidth = Math.max(
    136,
    Math.floor((innerWidth - bentoGap * (bentoCols - 1)) / bentoCols)
  );

  const pillarCols = width >= 660 ? 4 : 3;
  const pillarGap = 10;
  const pillarWidth = Math.max(
    88,
    Math.floor((innerWidth - pillarGap * (pillarCols - 1)) / pillarCols)
  );

  // Paused when tab is unfocused
  const nativeOrbAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (Platform.OS === 'web' || !isFocused) return;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(nativeOrbAnim, {
          toValue: 1,
          duration: 5400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(nativeOrbAnim, {
          toValue: 0,
          duration: 5400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [nativeOrbAnim, isFocused]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      if (unlockBannerTimerRef.current) clearTimeout(unlockBannerTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleDragStateChange = useCallback((dragging: boolean) => {
    scrollRef.current?.setNativeProps({ scrollEnabled: !dragging });
  }, []);

  const triggerLockedPrompt = useCallback(() => {
    setUnlockBanner(true);
    if (unlockBannerTimerRef.current) clearTimeout(unlockBannerTimerRef.current);
    unlockBannerTimerRef.current = setTimeout(() => setUnlockBanner(false), 5000);
  }, []);

  const handleToggleFavorite = useCallback((id: TrackId) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleBreathe = useCallback(() => {
    haptics.light();
    setBreatheEnabled((prev) => {
      const next = !prev;
      mixerEngine.setBreatheMode(next);
      AsyncStorage.setItem(BREATHE_STORAGE_KEY, next ? '1' : '0').catch(() => {});
      return next;
    });
  }, []);

  const handlePreviewToggle = useCallback(
    (id: TrackId) => {
      if (previewingIdRef.current === id) {
        mixerEngine.stopPreview();
        setPreviewingId(null);
        return;
      }
      setPreviewingId(id);
      triggerLockedPrompt();
      mixerEngine.previewTrack(id, 5000, () => {
        setPreviewingId((curr) => (curr === id ? null : curr));
      });
    },
    [triggerLockedPrompt]
  );

  // --- Custom Sound Upload Handlers ---
  const openUploadModal = () => {
    haptics.tick();
    setPickedFile(null);
    setUploadName('');
    setUploadCategory('asmr');
    setUploadError(null);
    setUploadModalOpen(true);
  };

  const handlePickAudio = async () => {
    haptics.tick();
    setUploadError(null);
    try {
      const picked = await pickAudioFile();
      if (!picked) return;
      setPickedFile(picked);
      if (!uploadName.trim()) {
        setUploadName(formatFilenameToTitle(picked.name));
      }
    } catch {
      setUploadError('Could not open file picker. Make sure audio files are accessible.');
    }
  };

  const handleSaveUpload = async () => {
    if (!pickedFile) {
      setUploadError('Choose an audio file first.');
      return;
    }
    setUploadBusy(true);
    setUploadError(null);
    try {
      const nextList = await saveNewCustomTrack({
        sourceUri: pickedFile.uri,
        ext: pickedFile.ext,
        name: uploadName.trim() || formatFilenameToTitle(pickedFile.name),
        category: uploadCategory,
        accent: uploadAccent,
      });

      const created = nextList[0];
      if (created) {
        mixerEngine.registerCustomTrack(toCustomTrackMeta(created));
        setTrackVolume(created.id, 0.55);
      }

      setStoredCustoms(nextList);
      setUploadModalOpen(false);
      setPickedFile(null);
      setUploadName('');
      setLayerFilter('custom');
      haptics.medium();
      showQuickToast('Uploaded');
    } catch {
      setUploadError('Failed to save audio file. Try a standard .m4a, .mp3, or .wav file.');
    } finally {
      setUploadBusy(false);
    }
  };

  const executeDeleteCustom = useCallback(
    async (id: TrackId) => {
      setTrackVolume(id, 0);
      mixerEngine.unregisterCustomTrack(id);
      const nextList = await removeCustomTrack(id);
      setStoredCustoms(nextList);
      setFavoriteIds((prev) => {
        if (!prev.includes(id)) return prev;
        const filtered = prev.filter((x) => x !== id);
        AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(filtered)).catch(() => {});
        return filtered;
      });
      if (soloTrackIdRef.current === id) {
        setSoloTrackId(null);
        preSoloMixRef.current = null;
      }
      haptics.light();
      showQuickToast('Removed');
    },
    [setTrackVolume, showQuickToast]
  );

  const handleDeleteCustom = useCallback(
    (track: TrackMeta) => {
      if (Platform.OS === 'web') {
        executeDeleteCustom(track.id);
        return;
      }
      Alert.alert(
        'Remove Uploaded Sound?',
        `Delete "${track.name}" from Nebula? Your original file in device storage won't be affected.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => executeDeleteCustom(track.id),
          },
        ]
      );
    },
    [executeDeleteCustom]
  );

  const handleSave = async () => {
    if (!sceneName.trim()) return;
    haptics.light();
    await saveCustomPreset(sceneName);
    setSceneName('');
    setShowSave(false);
    showQuickToast('Saved');
  };

  const handleClear = () => {
    if (activeTracks.length === 0) return;
    haptics.light();
    setSoloTrackId(null);
    preSoloMixRef.current = null;
    setUndoMix({ ...mix });
    clearMix();
    // Also mute any active custom tracks
    customTracks.forEach((t) => {
      if ((mix[t.id] ?? 0) > 0) setTrackVolume(t.id, 0);
    });
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setUndoMix(null), 6000);
  };

  const handleUndoClear = () => {
    if (!undoMix) return;
    haptics.light();
    applyMix(undoMix);
    setUndoMix(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  const handleToggleSolo = useCallback(
    (id: TrackId) => {
      if (soloTrackIdRef.current === id) {
        if (preSoloMixRef.current) applyMix(preSoloMixRef.current);
        preSoloMixRef.current = null;
        setSoloTrackId(null);
        return;
      }

      const currentMix = mixRef.current;
      if (!preSoloMixRef.current) {
        preSoloMixRef.current = { ...currentMix };
      }
      const targetLevel = (currentMix[id] ?? 0) > 0.05 ? currentMix[id] : 0.65;
      const clearedAll: Record<string, number> = { ...EMPTY_MIX };
      customTracks.forEach((t) => {
        clearedAll[t.id] = 0;
      });
      clearedAll[id] = targetLevel;
      applyMix(clearedAll as Partial<MixState>);
      setSoloTrackId(id);
    },
    [applyMix, customTracks]
  );

  const handleUserVolumeChange = useCallback(
    (id: TrackId, val: number) => {
      setSoloTrackId((prev) => {
        if (prev && prev !== id && val > 0) {
          preSoloMixRef.current = null;
          return null;
        }
        return prev;
      });
      setUndoMix(null);
      setTrackVolume(id, val);
    },
    [setTrackVolume]
  );

  const heroStatusLabel = soloTrackId
    ? 'Solo'
    : activeTracks.length === 0
      ? 'Silent'
      : isPlaying
        ? `${activeTracks.length} Playing${breatheEnabled ? ' · Breathe' : ''}`
        : `${activeTracks.length} Paused`;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      <View
        pointerEvents="none"
        style={[
          styles.topAura,
          Platform.OS === 'web'
            ? ({
                backgroundImage: `radial-gradient(circle, ${dominantAccent}26 0%, ${dominantAccent}00 70%)`,
              } as object)
            : { backgroundColor: `${dominantAccent}16` },
        ]}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Utility Bar */}
        <View style={styles.topUtilityRow}>
          <View style={styles.brandRow}>
            <View style={[styles.avatarCircle, { backgroundColor: theme.card }]}>
              <NebulaLogo size={20} primary={dominantAccent} secondary="#38bdf8" />
            </View>
            <AppText variant="h1" color="#ffffff">
              Nebula
            </AppText>
          </View>

          <View style={styles.circleActions}>
            {statusToast && (
              <View style={[styles.savedBadge, { backgroundColor: `${dominantAccent}22` }]}>
                <Check size={12} color={dominantAccent} />
                <AppText
                  variant="caption"
                  weight="bold"
                  color={dominantAccent}
                  style={styles.microText}
                >
                  {statusToast}
                </AppText>
              </View>
            )}

            {/* Upload Custom ASMR / Ambient Audio */}
            <Pressable
              onPress={openUploadModal}
              style={({ pressed }) => [
                styles.actionCircle,
                {
                  backgroundColor: uploadModalOpen ? `${dominantAccent}22` : theme.card,
                  borderColor:
                    customTracks.length > 0 ? `${dominantAccent}44` : 'rgba(255,255,255,0.08)',
                },
                pressed && { transform: [{ scale: 0.93 }] },
              ]}
              accessibilityLabel="Upload your own ASMR sound file"
            >
              <Upload
                size={16}
                color={customTracks.length > 0 ? dominantAccent : '#e4e4e7'}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.light();
                setSoloTrackId(null);
                preSoloMixRef.current = null;
                setUndoMix(null);
                randomizeMix();
              }}
              style={({ pressed }) => [
                styles.actionCircle,
                { backgroundColor: theme.card },
                pressed && { transform: [{ scale: 0.93 }] },
              ]}
              accessibilityLabel="Shuffle ambient mix"
            >
              <Shuffle size={16} color="#e4e4e7" />
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.tick();
                setShowSave((v) => !v);
              }}
              style={({ pressed }) => [
                styles.actionCircle,
                {
                  backgroundColor: showSave ? `${dominantAccent}22` : theme.card,
                  borderColor: showSave ? `${dominantAccent}66` : 'rgba(255,255,255,0.08)',
                },
                pressed && { transform: [{ scale: 0.93 }] },
              ]}
              accessibilityLabel="Save current mix as scene"
            >
              {showSave ? (
                <X size={16} color={dominantAccent} />
              ) : (
                <Plus size={17} color="#e4e4e7" />
              )}
            </Pressable>
          </View>
        </View>

        {/* Expandable Save Scene Input */}
        {showSave && (
          <View style={styles.saveRow}>
            <TextInput
              value={sceneName}
              onChangeText={setSceneName}
              placeholder="Name this scene..."
              placeholderTextColor="#71717a"
              style={[styles.input, { backgroundColor: theme.card }]}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              autoFocus
            />
            <Pressable
              onPress={handleSave}
              style={[styles.saveConfirmBtn, { backgroundColor: dominantAccent }]}
            >
              <AppText variant="body" weight="bold" color="#0D0D0F">
                Save
              </AppText>
            </Pressable>
          </View>
        )}

        {/* Horizontal Scene Pills Rail */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sceneRail}
        >
          {allPresets.map((preset) => {
            const selected = activePreset?.id === preset.id;
            return (
              <Pressable
                key={preset.id}
                onPress={() => {
                  haptics.tick();
                  setSoloTrackId(null);
                  preSoloMixRef.current = null;
                  setUndoMix(null);
                  applyMix(preset.mix);
                }}
                style={[
                  styles.scenePill,
                  {
                    backgroundColor: selected ? `${dominantAccent}1A` : theme.card,
                    borderColor: selected ? `${dominantAccent}66` : 'rgba(255,255,255,0.07)',
                  },
                ]}
              >
                {selected ? (
                  <View style={[styles.pillActiveDot, { backgroundColor: dominantAccent }]} />
                ) : (
                  <Sparkles size={12} color="#71717a" />
                )}
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color={selected ? dominantAccent : '#a1a1aa'}
                >
                  {preset.name}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Featured Hero Atmospheric Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.card,
              borderColor: isPlaying ? `${dominantAccent}38` : 'rgba(255,255,255,0.08)',
            },
          ]}
        >
          {Platform.OS === 'web' ? (
            <View
              pointerEvents="none"
              style={[
                styles.heroSheen,
                {
                  backgroundImage: `radial-gradient(circle, ${dominantAccent}${
                    isPlaying ? '33' : '1C'
                  } 0%, ${dominantAccent}00 70%)`,
                  animationName: 'nebulaOrbDrift',
                  animationDuration: '10.5s',
                  animationTimingFunction: 'ease-in-out',
                  animationIterationCount: 'infinite',
                  willChange: 'transform',
                } as object,
              ]}
            />
          ) : (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.heroSheen,
                {
                  backgroundColor: dominantAccent,
                  opacity: isPlaying ? 0.16 : 0.09,
                  transform: [
                    {
                      translateX: nativeOrbAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -24],
                      }),
                    },
                    {
                      translateY: nativeOrbAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 18],
                      }),
                    },
                    {
                      scale: nativeOrbAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.96, 1.08],
                      }),
                    },
                  ],
                },
              ]}
            />
          )}

          <View style={styles.heroTopRow}>
            <View style={styles.glassPill}>
              <View
                style={[
                  styles.glassDot,
                  { backgroundColor: isPlaying ? dominantAccent : '#71717a' },
                ]}
              />
              <AppText
                variant="caption"
                weight="semiBold"
                color="#e4e4e7"
                style={styles.microText}
              >
                {heroStatusLabel}
              </AppText>
            </View>

            <Pressable
              onPress={() => {
                haptics.light();
                togglePlay();
              }}
              style={({ pressed }) => [
                styles.heroCornerBtn,
                {
                  backgroundColor: isPlaying ? dominantAccent : 'rgba(255,255,255,0.08)',
                },
                pressed && { transform: [{ scale: 0.92 }] },
              ]}
              accessibilityLabel={isPlaying ? 'Pause mix' : 'Play mix'}
            >
              {isPlaying ? (
                <Pause size={18} color="#0D0D0F" fill="#0D0D0F" />
              ) : (
                <Play size={18} color="#ffffff" fill="#ffffff" style={{ marginLeft: 2 }} />
              )}
            </Pressable>
          </View>

          <View style={styles.heroBottom}>
            <AppText variant="h2" color="#ffffff" numberOfLines={1}>
              {activePreset
                ? activePreset.name
                : activeTracks.length
                  ? 'Custom Mix'
                  : 'Silent Room'}
            </AppText>

            {activeTracks.length > 0 && (
              <AppText variant="caption" color="#a1a1aa" numberOfLines={1}>
                {activeTracks.map((t) => t.name).join(' · ')}
              </AppText>
            )}

            <View style={styles.spectrumTrack}>
              {activeTracks.length === 0 ? (
                <View style={styles.spectrumEmpty} />
              ) : (
                activeTracks.map((t) => (
                  <View
                    key={t.id}
                    style={[
                      styles.spectrumSeg,
                      {
                        flex: Math.max(0.08, mix[t.id] ?? 0.08),
                        backgroundColor: t.accent,
                        opacity: isPlaying ? 0.95 : 0.45,
                      },
                    ]}
                  />
                ))
              )}
            </View>
          </View>
        </View>

        {/* Locked ASMR Supporter Prompt Banner */}
        {unlockBanner && !isSupporter && (
          <View style={[styles.unlockBanner, { backgroundColor: theme.card }]}>
            <View style={styles.unlockBannerLeft}>
              <Crown size={15} color="#FACC15" />
              <AppText variant="caption" weight="semiBold" color="#f4f4f5" style={{ flex: 1 }}>
                Unlock all 34 ASMR tracks, Pro AODs & 11 Themes in Settings.
              </AppText>
            </View>
            <Pressable
              onPress={() => {
                haptics.light();
                mixerEngine.stopPreview();
                setPreviewingId(null);
                setUnlockBanner(false);
                navigation.navigate('Settings' as never);
              }}
              style={styles.unlockCtaBtn}
            >
              <AppText variant="caption" weight="extraBold" color="#0D0D0F" style={{ fontSize: 11 }}>
                Unlock
              </AppText>
            </Pressable>
          </View>
        )}

        {/* Section Toolbar */}
        <View style={styles.sectionToolbar}>
          <AppText variant="eyebrow" color="#71717a">
            SOUNDS
          </AppText>

          <View style={styles.toolbarRight}>
            <Pressable
              onPress={handleToggleBreathe}
              style={[
                styles.microActionPill,
                breatheEnabled && {
                  borderColor: `${dominantAccent}66`,
                  backgroundColor: `${dominantAccent}1E`,
                },
              ]}
              accessibilityLabel="Toggle organic breathe volume drift"
            >
              <Waves size={12} color={breatheEnabled ? dominantAccent : '#a1a1aa'} />
              <AppText
                variant="caption"
                weight="semiBold"
                color={breatheEnabled ? dominantAccent : '#a1a1aa'}
                style={styles.microText}
              >
                Breathe
              </AppText>
            </Pressable>

            {undoMix ? (
              <Pressable
                onPress={handleUndoClear}
                style={[
                  styles.microActionPill,
                  { borderColor: `${dominantAccent}66`, backgroundColor: `${dominantAccent}1A` },
                ]}
              >
                <Undo2 size={12} color={dominantAccent} />
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color={dominantAccent}
                  style={styles.microText}
                >
                  Undo
                </AppText>
              </Pressable>
            ) : (
              <Pressable onPress={handleClear} style={styles.microActionPill}>
                <RotateCcw size={12} color="#a1a1aa" />
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color="#a1a1aa"
                  style={styles.microText}
                >
                  Clear
                </AppText>
              </Pressable>
            )}

            {soloTrackId && (
              <Pressable
                onPress={() => {
                  haptics.light();
                  handleToggleSolo(soloTrackId);
                }}
                style={[
                  styles.microActionPill,
                  { borderColor: `${dominantAccent}66`, backgroundColor: `${dominantAccent}1A` },
                ]}
              >
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color={dominantAccent}
                  style={styles.microText}
                >
                  Exit Solo
                </AppText>
              </Pressable>
            )}

            <View style={[styles.modeToggle, { backgroundColor: theme.card }]}>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setViewMode('bento');
                }}
                style={[
                  styles.modeToggleBtn,
                  viewMode === 'bento' && { backgroundColor: 'rgba(255,255,255,0.12)' },
                ]}
                accessibilityLabel="Bento card view"
              >
                <LayoutGrid size={13} color={viewMode === 'bento' ? '#ffffff' : '#71717a'} />
              </Pressable>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setViewMode('pillars');
                }}
                style={[
                  styles.modeToggleBtn,
                  viewMode === 'pillars' && { backgroundColor: 'rgba(255,255,255,0.12)' },
                ]}
                accessibilityLabel="Vertical pillar sliders view"
              >
                <Columns3 size={13} color={viewMode === 'pillars' ? '#ffffff' : '#71717a'} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Compact Search Input */}
        <View style={[styles.searchBox, { backgroundColor: theme.card }]}>
          <Search size={14} color="#71717a" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={`Search ${allTracks.length} sounds (rain, kisses, purr...)`}
            placeholderTextColor="#71717a"
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => {
                haptics.tick();
                setSearchQuery('');
              }}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <X size={14} color="#a1a1aa" />
            </Pressable>
          )}
        </View>

        {/* Horizontal Category Filter Rail */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { id: 'all', label: `All (${allTracks.length})` },
              { id: 'active', label: `Active (${activeTracks.length})` },
              { id: 'favorites', label: `Favorites (${favoriteIds.length})` },
              { id: 'custom', label: `My Uploads (${customTracks.length})` },
              { id: 'ambient', label: `Ambient (${ambientCount})` },
              { id: 'asmr', label: `ASMR Pack (${asmrCount})` },
            ] as const
          ).map((tab) => {
            const selected = layerFilter === tab.id;
            const isAsmrTab = tab.id === 'asmr';
            const isFavTab = tab.id === 'favorites';
            const isCustomTab = tab.id === 'custom';
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  haptics.tick();
                  setLayerFilter(tab.id);
                }}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selected ? `${dominantAccent}1E` : theme.card,
                    borderColor: selected ? `${dominantAccent}66` : 'rgba(255,255,255,0.07)',
                  },
                ]}
              >
                {isFavTab && (
                  <Star
                    size={11}
                    color="#FACC15"
                    fill={selected || favoriteIds.length > 0 ? '#FACC15' : 'transparent'}
                  />
                )}
                {isCustomTab && (
                  <Upload size={11} color={selected ? dominantAccent : '#a1a1aa'} />
                )}
                {isAsmrTab &&
                  (isSupporter ? (
                    <Crown size={11} color="#FACC15" />
                  ) : (
                    <Lock size={11} color="#FACC15" />
                  ))}
                <AppText
                  variant="caption"
                  weight="bold"
                  color={selected ? '#ffffff' : '#a1a1aa'}
                  style={styles.microText}
                >
                  {tab.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* ASMR Sub-Category Chips (shown when viewing ASMR Pack) */}
        {layerFilter === 'asmr' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subFilterRow}
          >
            {(
              [
                { id: 'all', label: `All ASMR (${asmrCount})` },
                ...(asmrSubCounts.uploads > 0
                  ? [{ id: 'uploads' as const, label: `My Uploads (${asmrSubCounts.uploads})` }]
                  : []),
                { id: 'mouth', label: `Mouth & Ears (${asmrSubCounts.mouth})` },
                { id: 'tingles', label: `Tingles & Taps (${asmrSubCounts.tingles})` },
                { id: 'cozy', label: `Cozy & Desk (${asmrSubCounts.cozy})` },
              ] as const
            ).map((sub) => {
              const selected = asmrSubFilter === sub.id;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => {
                    haptics.tick();
                    setAsmrSubFilter(sub.id);
                  }}
                  style={[
                    styles.subFilterPill,
                    {
                      backgroundColor: selected ? 'rgba(244,114,182,0.16)' : 'rgba(255,255,255,0.04)',
                      borderColor: selected ? 'rgba(244,114,182,0.55)' : 'rgba(255,255,255,0.07)',
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    weight="semiBold"
                    color={selected ? '#fbcfe8' : '#a1a1aa'}
                    style={styles.microText}
                  >
                    {sub.label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Sound Controls Grid */}
        {visibleTracks.length === 0 ? (
          <View style={[styles.emptyStateCard, { backgroundColor: theme.card }]}>
            <AppText variant="body" weight="bold" color="#e4e4e7">
              {searchQuery.trim()
                ? `No sounds match "${searchQuery.trim()}"`
                : layerFilter === 'custom'
                  ? 'No uploaded sounds yet'
                  : layerFilter === 'favorites'
                    ? 'Tap the star on any sound to pin it here'
                    : 'No active sounds'}
            </AppText>
            {layerFilter === 'custom' && (
              <Pressable
                onPress={openUploadModal}
                style={[styles.emptyUploadBtn, { backgroundColor: dominantAccent }]}
              >
                <Upload size={14} color="#0D0D0F" strokeWidth={2.4} />
                <AppText variant="caption" weight="extraBold" color="#0D0D0F">
                  Upload ASMR Audio
                </AppText>
              </Pressable>
            )}
          </View>
        ) : viewMode === 'bento' ? (
          <View style={styles.bentoGrid}>
            {visibleTracks.map((track) => {
              const locked = Boolean(track.supporterOnly && !isSupporter);
              return (
                <BentoSoundTile
                  key={track.id}
                  track={track}
                  volume={mix[track.id] ?? 0}
                  isPlaying={isPlaying}
                  isSoloed={soloTrackId === track.id}
                  isFavorite={favoriteSet.has(track.id)}
                  isPreviewing={previewingId === track.id}
                  locked={locked}
                  cardBg={theme.card}
                  width={bentoTileWidth}
                  onVolumeChange={handleUserVolumeChange}
                  onToggleSolo={handleToggleSolo}
                  onToggleFavorite={handleToggleFavorite}
                  onPreviewToggle={handlePreviewToggle}
                  onLockedPress={triggerLockedPrompt}
                  onDeleteCustom={track.isCustom ? handleDeleteCustom : undefined}
                  onDragStateChange={handleDragStateChange}
                />
              );
            })}
          </View>
        ) : (
          <View style={[styles.pillarsContainer, { backgroundColor: theme.card }]}>
            <View style={styles.pillarsGrid}>
              {visibleTracks.map((track) => {
                const locked = Boolean(track.supporterOnly && !isSupporter);
                return (
                  <VerticalPillarColumn
                    key={track.id}
                    track={track}
                    volume={mix[track.id] ?? 0}
                    isPlaying={isPlaying}
                    isPreviewing={previewingId === track.id}
                    locked={locked}
                    width={pillarWidth}
                    onVolumeChange={handleUserVolumeChange}
                    onPreviewToggle={handlePreviewToggle}
                    onDragStateChange={handleDragStateChange}
                  />
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Upload Custom Sound Modal */}
      <Modal
        visible={uploadModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setUploadModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setUploadModalOpen(false)}
          />
          <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <View style={[styles.modalIconBox, { backgroundColor: `${dominantAccent}20` }]}>
                  <Upload size={16} color={dominantAccent} />
                </View>
                <View>
                  <AppText variant="h3" color="#ffffff">
                    Upload Custom Sound
                  </AppText>
                  <AppText variant="caption" color="#a1a1aa" style={{ fontSize: 11 }}>
                    Layer your own .m4a, .mp3, or .wav loops offline
                  </AppText>
                </View>
              </View>

              <Pressable
                onPress={() => setUploadModalOpen(false)}
                style={styles.modalCloseBtn}
                accessibilityLabel="Close upload modal"
              >
                <X size={16} color="#a1a1aa" />
              </Pressable>
            </View>

            {/* File Picker Button */}
            <Pressable
              onPress={handlePickAudio}
              style={({ pressed }) => [
                styles.filePickerBox,
                pickedFile && { borderColor: `${dominantAccent}66`, backgroundColor: `${dominantAccent}10` },
                pressed && { opacity: 0.82 },
              ]}
            >
              <Music size={18} color={pickedFile ? dominantAccent : '#a1a1aa'} />
              <View style={{ flex: 1 }}>
                <AppText
                  variant="body"
                  weight="bold"
                  color={pickedFile ? '#ffffff' : '#e4e4e7'}
                  numberOfLines={1}
                >
                  {pickedFile ? pickedFile.name : 'Tap to choose an audio file'}
                </AppText>
                <AppText variant="caption" color="#71717a" style={{ fontSize: 11 }}>
                  {pickedFile
                    ? 'Tap to pick a different file'
                    : 'Supports .m4a, .mp3, .wav, .ogg, .aac'}
                </AppText>
              </View>
            </Pressable>

            {/* Track Name Input */}
            <View style={styles.fieldGroup}>
              <AppText variant="eyebrow" color="#71717a" style={{ fontSize: 10 }}>
                SOUND NAME
              </AppText>
              <TextInput
                value={uploadName}
                onChangeText={setUploadName}
                placeholder="e.g. Soft Whisper Loop"
                placeholderTextColor="#71717a"
                style={[styles.input, { backgroundColor: 'rgba(255,255,255,0.04)' }]}
                maxLength={32}
              />
            </View>

            {/* Category Selector */}
            <View style={styles.fieldGroup}>
              <AppText variant="eyebrow" color="#71717a" style={{ fontSize: 10 }}>
                CATEGORY
              </AppText>
              <View style={styles.catToggleRow}>
                {(['asmr', 'ambient'] as const).map((cat) => {
                  const selected = uploadCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        haptics.tick();
                        setUploadCategory(cat);
                      }}
                      style={[
                        styles.catPill,
                        selected && {
                          backgroundColor: `${dominantAccent}20`,
                          borderColor: `${dominantAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                      >
                        {cat === 'asmr' ? 'ASMR' : 'Ambient'}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Accent Color Swatches */}
            <View style={styles.fieldGroup}>
              <AppText variant="eyebrow" color="#71717a" style={{ fontSize: 10 }}>
                CARD ACCENT
              </AppText>
              <View style={styles.swatchRow}>
                {CUSTOM_ACCENT_SWATCHES.map((swatch) => {
                  const selected = uploadAccent === swatch;
                  return (
                    <Pressable
                      key={swatch}
                      onPress={() => {
                        haptics.tick();
                        setUploadAccent(swatch);
                      }}
                      style={[
                        styles.swatchCircle,
                        { backgroundColor: swatch },
                        selected && styles.swatchSelected,
                      ]}
                    >
                      {selected && <Check size={13} color="#0D0D0F" strokeWidth={3} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {uploadError && (
              <AppText variant="caption" weight="semiBold" color="#fb7185">
                {uploadError}
              </AppText>
            )}

            <Pressable
              onPress={handleSaveUpload}
              disabled={uploadBusy || !pickedFile}
              style={({ pressed }) => [
                styles.uploadSubmitBtn,
                {
                  backgroundColor: pickedFile ? dominantAccent : 'rgba(255,255,255,0.08)',
                  opacity: uploadBusy ? 0.65 : 1,
                },
                pressed && pickedFile && { transform: [{ scale: 0.98 }] },
              ]}
            >
              <Plus size={16} color={pickedFile ? '#0D0D0F' : '#71717a'} strokeWidth={2.6} />
              <AppText
                variant="body"
                weight="extraBold"
                color={pickedFile ? '#0D0D0F' : '#71717a'}
              >
                {uploadBusy ? 'Saving...' : 'Add to Mixer'}
              </AppText>
            </Pressable>

            {/* Existing Uploaded Sounds List */}
            {customTracks.length > 0 && (
              <View style={styles.uploadedListWrap}>
                <AppText variant="eyebrow" color="#71717a" style={{ fontSize: 10 }}>
                  YOUR UPLOADS ({customTracks.length})
                </AppText>
                <ScrollView style={styles.uploadedListScroll} showsVerticalScrollIndicator={false}>
                  {customTracks.map((t) => (
                    <View key={t.id} style={styles.uploadedRow}>
                      <View style={[styles.uploadedDot, { backgroundColor: t.accent }]} />
                      <View style={{ flex: 1 }}>
                        <AppText variant="caption" weight="bold" color="#f4f4f5" numberOfLines={1}>
                          {t.name}
                        </AppText>
                        <AppText variant="caption" color="#71717a" style={{ fontSize: 10 }}>
                          {t.category === 'asmr' ? 'ASMR' : 'Ambient'}
                        </AppText>
                      </View>
                      <Pressable
                        onPress={() => handleDeleteCustom(t)}
                        hitSlop={8}
                        style={styles.uploadedDelBtn}
                        accessibilityLabel={`Delete ${t.name}`}
                      >
                        <Trash2 size={14} color="#fb7185" />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  topAura: {
    position: 'absolute',
    top: -160,
    alignSelf: 'center',
    width: 460,
    height: 460,
    borderRadius: 230,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 190,
    gap: 14,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },

  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 99,
  },
  microText: { fontSize: 11 },
  actionCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  saveRow: { flexDirection: 'row', gap: 8 },
  input: {
    height: 44,
    borderRadius: 16,
    paddingHorizontal: 14,
    color: '#f4f4f5',
    fontSize: 13,
    fontFamily: FONTS.regular,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  saveConfirmBtn: {
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sceneRail: { gap: 8, paddingRight: 8 },
  scenePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  pillActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  heroCard: {
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    gap: 20,
    overflow: 'hidden',
  },
  heroSheen: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  glassPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  glassDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroCornerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBottom: {
    gap: 6,
  },
  spectrumTrack: {
    flexDirection: 'row',
    height: 5,
    borderRadius: 99,
    overflow: 'hidden',
    gap: 3,
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  spectrumEmpty: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)' },
  spectrumSeg: { height: '100%', borderRadius: 99 },

  unlockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.4)',
  },
  unlockBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  unlockCtaBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FACC15',
  },

  sectionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  microActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  modeToggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 2,
  },
  modeToggleBtn: {
    width: 28,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 40,
    borderRadius: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  searchInput: {
    flex: 1,
    color: '#f4f4f5',
    fontSize: 12.5,
    fontFamily: FONTS.regular,
    paddingVertical: 0,
  },

  filterRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },

  subFilterRow: {
    gap: 7,
    paddingRight: 8,
    marginTop: 4,
  },
  subFilterPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },

  emptyStateCard: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    gap: 12,
  },
  emptyUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 99,
  },

  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  bentoCard: {
    borderRadius: 24,
    padding: 15,
    borderWidth: 1,
    gap: 12,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  bentoGlowFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  starBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCaps: {
    fontSize: 10,
    letterSpacing: 0.9,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(250,204,21,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.28)',
  },
  lockCap: {
    fontSize: 9,
    letterSpacing: 0.8,
  },
  lockedBar: {
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(250,204,21,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  bentoPctCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bentoPct: {
    fontSize: 13,
  },

  pillarsContainer: {
    borderRadius: 26,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  pillarsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  pillarCol: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  lockedPillarBox: {
    width: '100%',
    height: 152,
    borderRadius: 18,
    backgroundColor: 'rgba(250,204,21,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillarFooter: {
    alignItems: 'center',
    gap: 4,
  },
  pillarLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pillarName: {
    fontSize: 10,
    letterSpacing: 0.8,
  },
  pillarLiveDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },

  // Upload Custom Sound Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 30,
    gap: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  modalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filePickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.16)',
  },
  fieldGroup: {
    gap: 7,
  },
  catToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  catPill: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  swatchCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  uploadSubmitBtn: {
    height: 46,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadedListWrap: {
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  uploadedListScroll: {
    maxHeight: 132,
  },
  uploadedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  uploadedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  uploadedDelBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(251,113,133,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});