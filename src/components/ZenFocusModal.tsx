import React, { useCallback, useEffect, useRef, useState } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Coffee,
  Crown,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCw,
  SlidersHorizontal,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import {
  AOD_STYLES,
  DEFAULT_AOD_CONFIG,
  formatTime,
  type AodConfig,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { AodClockFace } from './AodClockFace';
import { AodCustomizerModal } from './AodCustomizerModal';
import { TactileFader } from './TactileFader';
import { AppText } from './AppText';
import { haptics } from '../utils/haptics';

interface ZenFocusModalProps {
  visible: boolean;
  onClose: () => void;
  /** Open the live AOD Customizer sheet immediately on mount */
  initialCustomize?: boolean;
}

type DisplayMode = 'auto' | 'clock' | 'timer';

const AUTO_DIM_DELAY_MS = 4000;
const OPEN_DIM_DELAY_MS = 700;

function getClockParts(date: Date, use24Hour: boolean) {
  const rawH = date.getHours();
  const h = use24Hour ? rawH : rawH % 12 || 12;
  const hh = String(h).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const meridiem = rawH >= 12 ? 'PM' : 'AM';
  return { hh, mm, ss, meridiem };
}

function formatDateLine(date: Date) {
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function ZenFocusModal({
  visible,
  onClose,
  initialCustomize = false,
}: ZenFocusModalProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 620;

  const {
    isPlaying,
    masterVol,
    activeTracks,
    activePreset,
    dominantAccent,
    theme,
    prefs,
    sleepSecondsLeft,
    sleepProgress,
    pomoRunning,
    pomoPhase,
    pomoSecondsLeft,
    pomoProgress,
    togglePlay,
    setMasterVolume,
    togglePomo,
  } = useMixer();

  const [now, setNow] = useState(() => new Date());
  const [displayMode, setDisplayMode] = useState<DisplayMode>('auto');
  const [isAwake, setIsAwake] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState(false);

  const isSupporter = Boolean(prefs.supporterTier);
  const rawAod: AodConfig = { ...DEFAULT_AOD_CONFIG, ...(prefs.aod ?? {}) };
  const selectedPreset = AOD_STYLES.find((s) => s.id === rawAod.styleId);
  const effectiveStyleId =
    selectedPreset?.supporterOnly && !isSupporter ? 'minimal' : rawAod.styleId;

  const aod: AodConfig = { ...rawAod, styleId: effectiveStyleId };

  const hasActiveTimer = pomoRunning || sleepSecondsLeft !== null;
  const showingTimer =
    displayMode === 'timer'
      ? hasActiveTimer
      : displayMode === 'auto'
      ? hasActiveTimer
      : false;

  const activeTimerKind: 'pomodoro' | 'sleep' | null = pomoRunning
    ? 'pomodoro'
    : sleepSecondsLeft !== null
    ? 'sleep'
    : null;

  const primaryAccent =
    showingTimer && activeTimerKind === 'pomodoro' && pomoPhase === 'break'
      ? '#34d399'
      : dominantAccent;

  const dimAnim = useRef(new Animated.Value(0)).current;
  const controlsOpacity = useRef(new Animated.Value(0)).current;
  const shiftX = useRef(new Animated.Value(0)).current;
  const shiftY = useRef(new Animated.Value(0)).current;
  const dimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDimTimer = useCallback(() => {
    if (dimTimerRef.current) {
      clearTimeout(dimTimerRef.current);
      dimTimerRef.current = null;
    }
  }, []);

  const enterAodDim = useCallback(
    (duration = 1200) => {
      clearDimTimer();
      setIsAwake(false);
      const useNative = Platform.OS !== 'web';
      Animated.parallel([
        Animated.timing(dimAnim, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.timing(controlsOpacity, {
          toValue: 0,
          duration: Math.min(500, duration),
          easing: Easing.out(Easing.quad),
          useNativeDriver: useNative,
        }),
      ]).start();
    },
    [clearDimTimer, dimAnim, controlsOpacity]
  );

  const scheduleAutoDim = useCallback(
    (delay = AUTO_DIM_DELAY_MS) => {
      clearDimTimer();
      dimTimerRef.current = setTimeout(() => {
        enterAodDim(1200);
      }, delay);
    },
    [clearDimTimer, enterAodDim]
  );

  const wakeControls = useCallback(() => {
    setIsAwake(true);
    const useNative = Platform.OS !== 'web';
    Animated.parallel([
      Animated.timing(dimAnim, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.quad),
        useNativeDriver: useNative,
      }),
      Animated.timing(controlsOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.quad),
        useNativeDriver: useNative,
      }),
    ]).start();
    scheduleAutoDim(AUTO_DIM_DELAY_MS);
  }, [dimAnim, controlsOpacity, scheduleAutoDim]);

  // Auto-dim on open & reset on close
  useEffect(() => {
    if (!visible) {
      clearDimTimer();
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      setIsAwake(false);
      setIsLandscape(false);
      setCustomizeOpen(false);
      setUnlockNotice(false);
      setDisplayMode('auto');
      dimAnim.setValue(0);
      controlsOpacity.setValue(0);
      shiftX.setValue(0);
      shiftY.setValue(0);
      return;
    }

    if (initialCustomize) {
      // Open directly in live dimmed state with customizer sheet up
      setCustomizeOpen(true);
      setIsAwake(false);
      dimAnim.setValue(1);
      controlsOpacity.setValue(0);
      return;
    }

    dimAnim.setValue(0);
    controlsOpacity.setValue(0);
    setIsAwake(false);

    dimTimerRef.current = setTimeout(() => {
      enterAodDim(1400);
    }, OPEN_DIM_DELAY_MS);

    return () => clearDimTimer();
  }, [
    visible,
    initialCustomize,
    clearDimTimer,
    dimAnim,
    controlsOpacity,
    enterAodDim,
    shiftX,
    shiftY,
  ]);

  useEffect(() => {
    if (!visible) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [visible]);

  // Optional 60s OLED burn-in pixel-shift (paused while customizing)
  useEffect(() => {
    if (!visible || !aod.oledShift || customizeOpen) {
      shiftX.setValue(0);
      shiftY.setValue(0);
      return;
    }
    const useNative = Platform.OS !== 'web';
    const offsets = [
      { x: 0, y: 0 },
      { x: 5, y: -6 },
      { x: -5, y: -4 },
      { x: 4, y: 6 },
      { x: -6, y: 4 },
    ];
    let idx = 0;

    const id = setInterval(() => {
      idx = (idx + 1) % offsets.length;
      Animated.parallel([
        Animated.timing(shiftX, {
          toValue: offsets[idx].x,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(shiftY, {
          toValue: offsets[idx].y,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ]).start();
    }, 60000);

    return () => clearInterval(id);
  }, [visible, aod.oledShift, customizeOpen, shiftX, shiftY]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (visible) {
      activateKeepAwakeAsync('nebula-zen').catch(() => {});
    } else {
      deactivateKeepAwake('nebula-zen');
    }
    return () => {
      deactivateKeepAwake('nebula-zen');
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (customizeOpen) setCustomizeOpen(false);
        else onClose();
      } else if (e.code === 'Space' && !customizeOpen) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, customizeOpen, onClose, togglePlay]);

  const openCustomizer = () => {
    haptics.tick();
    clearDimTimer();
    setIsLandscape(false);
    setCustomizeOpen(true);
    // Dim to actual AOD brightness so user sees true brightness & face live
    enterAodDim(300);
  };

  const closeCustomizer = () => {
    haptics.tick();
    setCustomizeOpen(false);
    enterAodDim(500);
  };

  const handleProUnlockNotice = () => {
    setUnlockNotice(true);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setUnlockNotice(false), 3200);
  };

  const handleBackdropTap = () => {
    if (customizeOpen) {
      closeCustomizer();
      return;
    }
    if (isAwake) {
      enterAodDim(500);
    } else {
      haptics.tick();
      wakeControls();
    }
  };

  const cycleDisplayMode = () => {
    if (customizeOpen) return;
    if (!hasActiveTimer) {
      handleBackdropTap();
      return;
    }
    haptics.tick();
    setDisplayMode((prev) => (prev === 'clock' ? 'timer' : 'clock'));
    if (isAwake) scheduleAutoDim();
  };

  const toggleLandscape = () => {
    haptics.tick();
    setIsLandscape((prev) => !prev);
    scheduleAutoDim();
  };

  const { hh, mm, ss, meridiem } = getClockParts(now, aod.use24Hour);
  const timerFormatted =
    activeTimerKind === 'pomodoro'
      ? formatTime(pomoSecondsLeft)
      : formatTime(sleepSecondsLeft ?? 0);

  const timerProgress =
    activeTimerKind === 'pomodoro'
      ? pomoProgress
      : activeTimerKind === 'sleep'
      ? sleepProgress
      : 0;

  const sceneLabel = activePreset
    ? activePreset.name
    : activeTracks.length > 0
    ? `${activeTracks.length} sounds`
    : 'Quiet Space';

  const clockColor =
    aod.accentTint || aod.styleId === 'neon_pulse'
      ? primaryAccent
      : '#f4f4f5';

  const aodClockOpacity = dimAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, aod.dimLevel],
  });

  const aodMetaOpacity = dimAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.75, Math.max(0.22, aod.dimLevel - 0.1)],
  });

  const stageWidth = isLandscape ? height : width;
  const stageHeight = isLandscape ? width : height;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={() => {
        if (customizeOpen) closeCustomizer();
        else onClose();
      }}
    >
      <View style={[styles.root, { width, height }]}>
        <StatusBar hidden={visible} barStyle="light-content" backgroundColor="#000000" />

        {/* Rotatable Stage Container */}
        <View
          style={[
            styles.stageContainer,
            {
              width: stageWidth,
              height: stageHeight,
              paddingTop: isLandscape ? 16 : Math.max(insets.top, 20),
              paddingBottom: isLandscape ? 18 : Math.max(insets.bottom, 26),
              paddingLeft: isLandscape ? Math.max(insets.bottom, 24) : 22,
              paddingRight: isLandscape ? Math.max(insets.top, 24) : 22,
              transform: [{ rotate: isLandscape ? '90deg' : '0deg' }],
            },
          ]}
        >
          {/* Neon Glow Pro OLED Edge-Lighting Frame */}
          {aod.styleId === 'neon_pulse' && (
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  borderWidth: 2,
                  borderRadius: 34,
                  borderColor: primaryAccent,
                  opacity: dimAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.45, Math.max(0.18, aod.dimLevel * 0.55)],
                  }),
                },
              ]}
            />
          )}

          {/* Full-stage tap target to wake / re-dim */}
          <Pressable style={StyleSheet.absoluteFill} onPress={handleBackdropTap} />

          <View
            style={[styles.inner, isLandscape && styles.innerLandscape]}
            pointerEvents="box-none"
          >
            {/* Top Bar (wake-on-tap only) */}
            <Animated.View
              style={[styles.topBar, { opacity: controlsOpacity }]}
              pointerEvents={isAwake && !customizeOpen ? 'box-none' : 'none'}
            >
              <AppText variant="caption" weight="medium" color="#52525b">
                Tap to dim
              </AppText>

              <View style={styles.topBtns}>
                <Pressable
                  onPress={openCustomizer}
                  style={({ pressed }) => [
                    styles.iconCircle,
                    { backgroundColor: theme.card },
                    pressed && { opacity: 0.75 },
                  ]}
                  accessibilityLabel="Customize AOD screen"
                >
                  <SlidersHorizontal size={16} color={primaryAccent} />
                </Pressable>

                <Pressable
                  onPress={toggleLandscape}
                  style={({ pressed }) => [
                    styles.iconCircle,
                    {
                      backgroundColor: isLandscape ? `${primaryAccent}22` : theme.card,
                      borderColor: isLandscape
                        ? `${primaryAccent}66`
                        : 'rgba(255,255,255,0.08)',
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                  accessibilityLabel={
                    isLandscape ? 'Switch to portrait mode' : 'Switch to landscape desk mode'
                  }
                >
                  <RotateCw
                    size={16}
                    color={isLandscape ? primaryAccent : '#e2e8f0'}
                  />
                </Pressable>

                <Pressable
                  onPress={() => {
                    haptics.tick();
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.iconCircle,
                    { backgroundColor: theme.card },
                    pressed && { opacity: 0.75 },
                  ]}
                  accessibilityLabel="Close Zen Focus mode"
                >
                  <Minimize2 size={17} color="#e2e8f0" />
                </Pressable>
              </View>
            </Animated.View>

            {/* Pure AOD Centerpiece (shifts cleanly into upper window while customizing) */}
            <Animated.View
              pointerEvents="box-none"
              style={[
                styles.centerStage,
                customizeOpen && styles.centerStageCustomizing,
                { transform: [{ translateX: shiftX }, { translateY: shiftY }] },
              ]}
            >
              {(aod.showSceneName || showingTimer) && (
                <Animated.View style={[styles.aodHeaderRow, { opacity: aodMetaOpacity }]}>
                  {showingTimer && activeTimerKind === 'pomodoro' ? (
                    pomoPhase === 'work' ? (
                      <Timer size={12} color={primaryAccent} />
                    ) : (
                      <Coffee size={12} color={primaryAccent} />
                    )
                  ) : showingTimer && activeTimerKind === 'sleep' ? (
                    <Moon size={12} color={primaryAccent} />
                  ) : null}
                  <AppText variant="eyebrow" weight="bold" color="#a1a1aa" style={styles.aodLabel}>
                    {showingTimer
                      ? activeTimerKind === 'pomodoro'
                        ? pomoPhase === 'work'
                          ? 'FOCUS'
                          : 'BREAK'
                        : 'SLEEP'
                      : aod.styleId === 'cyber_matrix'
                      ? `[ ${sceneLabel.toUpperCase()} ]`
                      : sceneLabel.toUpperCase()}
                  </AppText>
                </Animated.View>
              )}

              <Pressable onPress={cycleDisplayMode} style={styles.clockPressable}>
                <Animated.View style={{ opacity: aodClockOpacity }}>
                  <AodClockFace
                    aod={aod}
                    hh={hh}
                    mm={mm}
                    ss={ss}
                    meridiem={meridiem}
                    showingTimer={showingTimer}
                    timerFormatted={timerFormatted}
                    timerProgress={timerProgress}
                    primaryAccent={primaryAccent}
                    clockColor={clockColor}
                    isPlaying={isPlaying}
                    isWide={isWide || isLandscape}
                  />
                </Animated.View>
              </Pressable>

              {aod.styleId === 'classic_serif' && (
                <Animated.View
                  style={[
                    styles.styleDivider,
                    {
                      opacity: aodMetaOpacity,
                      backgroundColor: 'rgba(255,255,255,0.2)',
                    },
                  ]}
                />
              )}

              <Animated.View style={[styles.metaWrap, { opacity: aodMetaOpacity }]}>
                {showingTimer ? (
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${timerProgress * 100}%`,
                          backgroundColor: primaryAccent,
                        },
                      ]}
                    />
                  </View>
                ) : aod.showDate ? (
                  <AppText variant="body" weight="medium" color="#a1a1aa" style={styles.dateLine}>
                    {aod.styleId === 'cyber_matrix'
                      ? `// ${formatDateLine(now).toUpperCase()}`
                      : formatDateLine(now)}
                  </AppText>
                ) : null}

                {!isPlaying && !customizeOpen && (
                  <AppText
                    variant="caption"
                    weight="medium"
                    color="#52525b"
                    style={styles.pausedTag}
                  >
                    Paused
                  </AppText>
                )}
              </Animated.View>
            </Animated.View>

            {/* Bottom Controls (wake-on-tap only) */}
            <Animated.View
              style={[
                styles.bottomControls,
                isLandscape && styles.bottomControlsLandscape,
                { opacity: controlsOpacity },
              ]}
              pointerEvents={isAwake && !customizeOpen ? 'box-none' : 'none'}
            >
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => {
                    haptics.light();
                    togglePlay();
                    scheduleAutoDim();
                  }}
                  style={({ pressed }) => [
                    styles.playOrb,
                    isLandscape && styles.playOrbCompact,
                    { backgroundColor: primaryAccent },
                    pressed && { transform: [{ scale: 0.93 }] },
                  ]}
                  accessibilityLabel={isPlaying ? 'Pause soundscape' : 'Play soundscape'}
                >
                  {isPlaying ? (
                    <Pause size={isLandscape ? 19 : 22} color="#0D0D0F" fill="#0D0D0F" />
                  ) : (
                    <Play
                      size={isLandscape ? 19 : 22}
                      color="#0D0D0F"
                      fill="#0D0D0F"
                      style={{ marginLeft: 2 }}
                    />
                  )}
                </Pressable>

                {showingTimer && activeTimerKind === 'pomodoro' && (
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      togglePomo();
                      scheduleAutoDim();
                    }}
                    style={[styles.pomoTogglePill, { backgroundColor: theme.card }]}
                  >
                    <Timer size={13} color={primaryAccent} />
                    <AppText variant="caption" weight="bold" color="#cbd5e1">
                      {pomoRunning ? 'Pause Timer' : 'Resume Timer'}
                    </AppText>
                  </Pressable>
                )}
              </View>

              <View
                style={[
                  styles.volumeDock,
                  isLandscape && styles.volumeDockLandscape,
                  { backgroundColor: theme.card },
                ]}
              >
                <Pressable
                  onPress={() => {
                    haptics.tick();
                    setMasterVolume(masterVol === 0 ? 0.85 : 0);
                    scheduleAutoDim();
                  }}
                  hitSlop={8}
                >
                  {masterVol === 0 ? (
                    <VolumeX size={16} color="#64748b" />
                  ) : (
                    <Volume2 size={16} color={primaryAccent} />
                  )}
                </Pressable>
                <View style={{ flex: 1 }}>
                  <TactileFader
                    value={masterVol}
                    accent={primaryAccent}
                    height={24}
                    onChange={(v) => {
                      setMasterVolume(v);
                      scheduleAutoDim();
                    }}
                    accessibilityLabel="Master volume"
                  />
                </View>
                <AppText variant="numeric" color="#94a3b8" style={styles.volPct}>
                  {Math.round(masterVol * 100)}%
                </AppText>
              </View>
            </Animated.View>
          </View>
        </View>

        {/* Inline Pro Unlock Notice */}
        {unlockNotice && (
          <View style={[styles.unlockToast, { top: Math.max(insets.top, 20) + 8 }]}>
            <Crown size={14} color="#FACC15" />
            <AppText variant="caption" weight="bold" color="#ffffff">
              Unlock Pro AODs with a Supporter Code in Settings
            </AppText>
          </View>
        )}

        {/* Live AOD Customizer Sheet (rendered in-place over the live AOD) */}
        <AodCustomizerModal
          visible={customizeOpen}
          asOverlay
          onClose={closeCustomizer}
          onRequestUnlock={handleProUnlockNotice}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    justifyContent: 'space-between',
  },
  innerLandscape: {
    maxWidth: 820,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    zIndex: 10,
  },
  topBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  centerStageCustomizing: {
    justifyContent: 'flex-start',
    paddingTop: 12,
  },
  aodHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aodLabel: {
    fontSize: 11,
    letterSpacing: 2.2,
  },
  clockPressable: {
    alignItems: 'center',
  },
  styleDivider: {
    width: 64,
    height: 2,
    borderRadius: 99,
    marginVertical: 2,
  },
  metaWrap: {
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 190,
    marginTop: 2,
  },
  dateLine: {
    fontSize: 14,
    letterSpacing: 0.4,
  },
  pausedTag: {
    fontSize: 11,
    letterSpacing: 1,
  },
  progressTrack: {
    width: '100%',
    height: 2.5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  bottomControls: {
    alignItems: 'center',
    gap: 14,
    zIndex: 10,
  },
  bottomControlsLandscape: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOrbCompact: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  pomoTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  volumeDock: {
    width: '100%',
    maxWidth: 360,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  volumeDockLandscape: {
    flex: 1,
    maxWidth: 320,
  },
  volPct: {
    fontSize: 12,
    width: 36,
    textAlign: 'right',
  },
  unlockToast: {
    position: 'absolute',
    zIndex: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 99,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.45)',
  },
});