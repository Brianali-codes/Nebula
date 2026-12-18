import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowUpRight,
  Check,
  Columns3,
  Crown,
  LayoutGrid,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react-native';
import { EMPTY_MIX, TRACKS, type TrackId, type TrackMeta } from '../audio/mixerEngine';
import { FONTS, getGreeting, renderTrackIcon, type MixState } from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import {
  EqualizerBars,
  TactileFader,
  VerticalTactileFader,
} from '../components/TactileFader';
import { NebulaLogo } from '../components/NebulaLogo';
import { AppText } from '../components/AppText';
import { haptics } from '../utils/haptics';

type ViewMode = 'bento' | 'pillars';
type LayerFilter = 'all' | 'active' | 'ambient' | 'asmr';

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

/** Smart-home style 2-column Bento sound card: tap to toggle, long-press to Solo, or lock overlay for ASMR */
function BentoSoundTile({
  track,
  volume,
  isPlaying,
  isSoloed,
  locked,
  cardBg,
  width,
  onVolumeChange,
  onToggleSolo,
  onLockedPress,
}: {
  track: TrackMeta;
  volume: number;
  isPlaying: boolean;
  isSoloed: boolean;
  locked: boolean;
  cardBg: string;
  width: number;
  onVolumeChange: (v: number) => void;
  onToggleSolo: () => void;
  onLockedPress: () => void;
}) {
  const lastNonZeroRef = useRef(0.55);
  if (volume > 0.05) lastNonZeroRef.current = volume;
  const active = !locked && volume > 0.01;

  return (
    <View
      style={[
        styles.bentoCard,
        {
          width,
          backgroundColor: cardBg,
          borderColor: locked
            ? 'rgba(250,204,21,0.18)'
            : isSoloed
            ? track.accent
            : active
            ? `${track.accent}44`
            : 'rgba(255,255,255,0.06)',
          opacity: locked ? 0.78 : 1,
        },
      ]}
    >
      {active && (
        <View
          pointerEvents="none"
          style={[
            styles.bentoGlowFill,
            {
              width: `${Math.round(volume * 100)}%`,
              backgroundColor: `${track.accent}0E`,
            },
          ]}
        />
      )}

      {/* Entire upper tile area is one clean touch target: tap to toggle, long-press to Solo */}
      <Pressable
        onPress={() => {
          if (locked) {
            haptics.tick();
            onLockedPress();
            return;
          }
          haptics.light();
          onVolumeChange(active ? 0 : lastNonZeroRef.current);
        }}
        onLongPress={() => {
          if (locked) {
            onLockedPress();
            return;
          }
          haptics.medium();
          onToggleSolo();
        }}
        delayLongPress={320}
        style={({ pressed }) => [
          styles.bentoTapArea,
          pressed && { opacity: 0.82 },
        ]}
        accessibilityLabel={
          locked
            ? `${track.name}. Locked Supporter ASMR track.`
            : `${track.name}. Tap to toggle, long press to solo.`
        }
      >
        <View style={styles.bentoTop}>
          <View
            style={[
              styles.circularIconBadge,
              {
                backgroundColor: locked
                  ? 'rgba(250,204,21,0.1)'
                  : active
                  ? `${track.accent}24`
                  : 'rgba(255,255,255,0.05)',
                borderColor: locked
                  ? 'rgba(250,204,21,0.28)'
                  : active
                  ? `${track.accent}55`
                  : 'rgba(255,255,255,0.07)',
              },
            ]}
          >
            {renderTrackIcon(track.id, locked ? '#a1a1aa' : active ? track.accent : '#71717a', 18)}
          </View>

          {locked ? (
            <View style={styles.lockPill}>
              <Lock size={10} color="#FACC15" />
              <AppText variant="eyebrow" weight="extraBold" color="#FACC15" style={styles.lockCap}>
                ASMR
              </AppText>
            </View>
          ) : (
            <AppText
              variant="eyebrow"
              weight="extraBold"
              color={isSoloed ? track.accent : active ? track.accent : '#52525b'}
              style={styles.statusCaps}
            >
              {isSoloed ? 'SOLO' : active ? 'ON' : 'OFF'}
            </AppText>
          )}
        </View>

        <View style={styles.bentoMid}>
          <AppText variant="h3" color={active ? '#f4f4f5' : '#a1a1aa'} numberOfLines={1}>
            {track.name}
          </AppText>
          <View style={styles.bentoReadoutRow}>
            <AppText
              variant="eyebrow"
              color="#52525b"
              style={styles.bentoSubLabel}
              numberOfLines={1}
            >
              {locked ? 'Supporter' : track.subtitle.split(' ')[0]}
            </AppText>
            <View style={styles.bentoPctCluster}>
              {active && isPlaying && <EqualizerBars active color={track.accent} />}
              <AppText
                variant="numeric"
                color={active ? '#ffffff' : '#71717a'}
                style={styles.bentoPct}
              >
                {locked ? 'LOCK' : `${Math.round(volume * 100)}%`}
              </AppText>
            </View>
          </View>
        </View>
      </Pressable>

      {locked ? (
        <Pressable onPress={onLockedPress} style={styles.lockedBar}>
          <Lock size={11} color="#FACC15" />
          <AppText variant="caption" weight="bold" color="#FACC15" style={{ fontSize: 10 }}>
            Supporter Pack
          </AppText>
        </Pressable>
      ) : (
        <TactileFader
          value={volume}
          accent={track.accent}
          height={28}
          onChange={onVolumeChange}
          accessibilityLabel={`${track.name} volume`}
        />
      )}
    </View>
  );
}

/** Vertical capsule fader column */
function VerticalPillarColumn({
  track,
  volume,
  isPlaying,
  locked,
  width,
  onVolumeChange,
  onLockedPress,
}: {
  track: TrackMeta;
  volume: number;
  isPlaying: boolean;
  locked: boolean;
  width: number;
  onVolumeChange: (v: number) => void;
  onLockedPress: () => void;
}) {
  const lastNonZeroRef = useRef(0.55);
  if (volume > 0.05) lastNonZeroRef.current = volume;
  const active = !locked && volume > 0.01;

  return (
    <View style={[styles.pillarCol, { width, opacity: locked ? 0.65 : 1 }]}>
      {locked ? (
        <Pressable onPress={onLockedPress} style={styles.lockedPillarBox}>
          <Lock size={18} color="#FACC15" />
          <AppText variant="eyebrow" color="#FACC15" style={{ fontSize: 9 }}>
            ASMR
          </AppText>
        </Pressable>
      ) : (
        <VerticalTactileFader
          value={volume}
          accent={track.accent}
          height={152}
          onChange={onVolumeChange}
          accessibilityLabel={`${track.name} vertical volume`}
        />
      )}

      <Pressable
        onPress={() => {
          if (locked) {
            haptics.tick();
            onLockedPress();
            return;
          }
          haptics.light();
          onVolumeChange(active ? 0 : lastNonZeroRef.current);
        }}
        style={styles.pillarFooter}
      >
        <View style={styles.pillarLabelRow}>
          {renderTrackIcon(track.id, locked ? '#71717a' : active ? track.accent : '#71717a', 13)}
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
}

export function MixerScreen() {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const {
    isPlaying,
    masterVol,
    mix,
    activeTracks,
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
  const [showSave, setShowSave] = useState(false);
  const [sceneName, setSceneName] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [unlockBanner, setUnlockBanner] = useState(false);

  const [undoMix, setUndoMix] = useState<MixState | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [soloTrackId, setSoloTrackId] = useState<TrackId | null>(null);
  const preSoloMixRef = useRef<MixState | null>(null);

  const isSupporter = Boolean(prefs.supporterTier);

  const ambientCount = useMemo(() => TRACKS.filter((t) => t.category === 'ambient').length, []);
  const asmrCount = useMemo(() => TRACKS.filter((t) => t.category === 'asmr').length, []);

  const visibleTracks = useMemo(() => {
    if (layerFilter === 'all') return TRACKS;
    if (layerFilter === 'active') return TRACKS.filter((t) => (mix[t.id] ?? 0) > 0.01);
    return TRACKS.filter((t) => t.category === layerFilter);
  }, [layerFilter, mix]);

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

  // Native-only driver (Web uses CSS compositor @keyframes instead)
  const nativeOrbAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (Platform.OS === 'web') return;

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
  }, [nativeOrbAnim]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      if (unlockBannerTimerRef.current) clearTimeout(unlockBannerTimerRef.current);
    };
  }, []);

  const triggerLockedPrompt = () => {
    setUnlockBanner(true);
    if (unlockBannerTimerRef.current) clearTimeout(unlockBannerTimerRef.current);
    unlockBannerTimerRef.current = setTimeout(() => setUnlockBanner(false), 5000);
  };

  const handleSave = async () => {
    if (!sceneName.trim()) return;
    haptics.light();
    await saveCustomPreset(sceneName);
    setSceneName('');
    setShowSave(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleClear = () => {
    if (activeTracks.length === 0) return;
    haptics.light();
    setSoloTrackId(null);
    preSoloMixRef.current = null;
    setUndoMix({ ...mix });
    clearMix();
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

  const handleToggleSolo = (id: TrackId) => {
    if (soloTrackId === id) {
      if (preSoloMixRef.current) applyMix(preSoloMixRef.current);
      preSoloMixRef.current = null;
      setSoloTrackId(null);
      return;
    }

    if (!preSoloMixRef.current) {
      preSoloMixRef.current = { ...mix };
    }
    const targetLevel = (mix[id] ?? 0) > 0.05 ? mix[id] : 0.65;
    applyMix({ ...EMPTY_MIX, [id]: targetLevel });
    setSoloTrackId(id);
  };

  const handleUserVolumeChange = (id: TrackId, val: number) => {
    if (soloTrackId && soloTrackId !== id && val > 0) {
      setSoloTrackId(null);
      preSoloMixRef.current = null;
    }
    setUndoMix(null);
    setTrackVolume(id, val);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      {/* Lightweight static radial ambient glow */}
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
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Utility Bar */}
        <View style={styles.topUtilityRow}>
          <View style={[styles.avatarCircle, { backgroundColor: theme.card }]}>
            <NebulaLogo size={24} primary={dominantAccent} secondary="#38bdf8" />
          </View>

          <View style={styles.circleActions}>
            {savedToast && (
              <View style={[styles.savedBadge, { backgroundColor: `${dominantAccent}22` }]}>
                <Check size={12} color={dominantAccent} />
                <AppText
                  variant="caption"
                  weight="bold"
                  color={dominantAccent}
                  style={styles.microText}
                >
                  Saved
                </AppText>
              </View>
            )}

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

        {/* Greeting & Micro Telemetry Line */}
        <View style={styles.greetingBlock}>
          <AppText variant="h1" color="#ffffff">
            {getGreeting()}
            {prefs.name ? `, ${prefs.name}` : ', Nebula'}
          </AppText>

          <View style={styles.telemetryRow}>
            <View
              style={[
                styles.telemetryDot,
                { backgroundColor: isPlaying ? dominantAccent : '#52525b' },
              ]}
            />
            <AppText variant="eyebrow" color="#71717a" style={styles.telemetryText}>
              {isPlaying ? 'PLAYING' : 'PAUSED'} · {activeTracks.length} LAYERS ON · MASTER{' '}
              {Math.round(masterVol * 100)}%
            </AppText>
          </View>
        </View>

        {/* Expandable Save Scene Input */}
        {showSave && (
          <View style={styles.saveRow}>
            <TextInput
              value={sceneName}
              onChangeText={setSceneName}
              placeholder="Name this scene (e.g. Late Study)..."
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

          {/* Top Row: Floating Telemetry Badges + Circular Corner Play/Pause */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgesCol}>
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
                  {soloTrackId
                    ? 'Solo Isolation'
                    : isPlaying
                    ? 'Gapless Loop'
                    : 'Ready to Play'}
                </AppText>
              </View>

              <View style={styles.glassPill}>
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color="#e4e4e7"
                  style={styles.microText}
                >
                  {activeTracks.length} / {TRACKS.length} Active
                </AppText>
              </View>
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

          {/* Bottom Row: Scene Title + Proportional Mix Spectrum + Arrow Orb */}
          <View style={styles.heroBottomRow}>
            <View style={{ flex: 1, gap: 6 }}>
              <AppText variant="h2" color="#ffffff" numberOfLines={1}>
                {activePreset
                  ? activePreset.name
                  : activeTracks.length
                  ? 'Custom Mix'
                  : 'Silent Room'}
              </AppText>
              <AppText variant="caption" color="#a1a1aa" numberOfLines={1}>
                {activeTracks.length > 0
                  ? activeTracks.map((t) => t.name).join(' · ')
                  : 'Turn on any sound tile below'}
              </AppText>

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

            <Pressable
              onPress={() => {
                haptics.light();
                togglePlay();
              }}
              style={styles.heroArrowCircle}
              accessibilityLabel={isPlaying ? 'Pause playback' : 'Start playback'}
            >
              <ArrowUpRight size={17} color="#e4e4e7" />
            </Pressable>
          </View>
        </View>

        {/* Locked ASMR Supporter Prompt Banner */}
        {unlockBanner && !isSupporter && (
          <View style={[styles.unlockBanner, { backgroundColor: theme.card }]}>
            <View style={styles.unlockBannerLeft}>
              <Crown size={15} color="#FACC15" />
              <AppText variant="caption" weight="semiBold" color="#f4f4f5" style={{ flex: 1 }}>
                {asmrCount}-track ASMR Pack & 11 Themes unlock with a Ko-fi Supporter Code.
              </AppText>
            </View>
            <Pressable
              onPress={() => {
                haptics.light();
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
            SOUND LAYERS
          </AppText>

          <View style={styles.toolbarRight}>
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

        {/* Horizontal Category Filter Rail (All / Active / Ambient / ASMR) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { id: 'all', label: `All (${TRACKS.length})` },
              { id: 'active', label: `Active (${activeTracks.length})` },
              { id: 'ambient', label: `Ambient (${ambientCount})` },
              { id: 'asmr', label: `ASMR Pack (${asmrCount})` },
            ] as const
          ).map((tab) => {
            const selected = layerFilter === tab.id;
            const isAsmrTab = tab.id === 'asmr';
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

        {/* Sound Controls Grid */}
        {visibleTracks.length === 0 ? (
          <View style={[styles.emptyStateCard, { backgroundColor: theme.card }]}>
            <AppText variant="body" weight="bold" color="#e4e4e7">
              No active sound layers
            </AppText>
            <AppText variant="caption" color="#71717a">
              Switch to All, Ambient, or ASMR Pack to turn on layers.
            </AppText>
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
                  locked={locked}
                  cardBg={theme.card}
                  width={bentoTileWidth}
                  onVolumeChange={(v) => handleUserVolumeChange(track.id, v)}
                  onToggleSolo={() => handleToggleSolo(track.id)}
                  onLockedPress={triggerLockedPrompt}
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
                    locked={locked}
                    width={pillarWidth}
                    onVolumeChange={(v) => handleUserVolumeChange(track.id, v)}
                    onLockedPress={triggerLockedPrompt}
                  />
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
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
    gap: 16,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },

  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarCircle: {
    width: 42,
    height: 42,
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

  greetingBlock: {
    gap: 5,
    marginTop: -2,
  },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  telemetryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  telemetryText: {
    letterSpacing: 1.1,
    fontVariant: ['tabular-nums'],
  },

  saveRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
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
    gap: 22,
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  heroBadgesCol: {
    gap: 6,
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
  heroBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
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
  heroArrowCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },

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
    gap: 7,
  },
  microActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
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

  emptyStateCard: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    gap: 4,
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
    gap: 14,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  bentoTapArea: {
    gap: 14,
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
  bentoMid: {
    gap: 4,
  },
  bentoReadoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoSubLabel: {
    fontSize: 10,
    letterSpacing: 0.9,
  },
  bentoPctCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bentoPct: {
    fontSize: 15,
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
});