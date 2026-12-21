import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Battery from 'expo-battery';
import {
  Animated,
  AppState,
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
  Headphones,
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
import {
  applyAodHardwareDim,
  captureBaselineBrightness,
  restoreAodBrightness,
} from '../utils/aodBrightness';
import { haptics } from '../utils/haptics';

interface ZenFocusModalProps {
  visible: boolean;
  onClose: () => void;
  /** Open the live AOD Customizer sheet immediately on mount */
  initialCustomize?: boolean;
}

type DisplayMode = 'auto' | 'clock' | 'timer';

const AUTO_DIM_DELAY_MS = 4000;
const OPEN_DIM_DELAY_MS = 650;
const USE_NATIVE = Platform.OS !== 'web';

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
  const { width: winW, height: winH } = useWindowDimensions();

  const [modalSize, setModalSize] = useState({ width: winW, height: winH });
  const width = modalSize.width;
  const height = modalSize.height;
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
  const [isDimmed, setIsDimmed] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState(false);
  const [lowPowerMode, setLowPowerMode] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const isSupporter = Boolean(prefs.supporterTier);
  const rawAod: AodConfig = { ...DEFAULT_AOD_CONFIG, ...(prefs.aod ?? {}) };
  const selectedPreset = AOD_STYLES.find((s) => s.id === rawAod.styleId);
  const effectiveStyleId =
    selectedPreset?.supporterOnly && !isSupporter ? 'minimal' : rawAod.styleId;

  const aod: AodConfig = useMemo(
    () => ({ ...rawAod, styleId: effectiveStyleId }),
    [
      rawAod.fontId,
      rawAod.use24Hour,
      rawAod.showSeconds,
      rawAod.showDate,
      rawAod.showSceneName,
      rawAod.dimLevel,
      rawAod.oledShift,
      rawAod.accentTint,
      effectiveStyleId,
    ]
  );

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

  const conservePower = (!customizeOpen && isDimmed && !isAwake) || lowPowerMode;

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
    (duration = 1100) => {
      clearDimTimer();
      setIsAwake(false);
      setIsDimmed(true);
      Animated.parallel([
        Animated.timing(dimAnim, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(controlsOpacity, {
          toValue: 0,
          duration: Math.min(450, duration),
          easing: Easing.out(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
      ]).start();
    },
    [clearDimTimer, dimAnim, controlsOpacity]
  );

  const scheduleAutoDim = useCallback(
    (delay = AUTO_DIM_DELAY_MS) => {
      clearDimTimer();
      dimTimerRef.current = setTimeout(() => {
        enterAodDim(1100);
      }, delay);
    },
    [clearDimTimer, enterAodDim]
  );

  const wakeControls = useCallback(() => {
    setIsAwake(true);
    setIsDimmed(false);
    Animated.parallel([
      Animated.timing(dimAnim, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(controlsOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
    scheduleAutoDim(AUTO_DIM_DELAY_MS);
  }, [dimAnim, controlsOpacity, scheduleAutoDim]);

  // Monitor OS Low Power Mode (Battery Saver) via expo-battery
  useEffect(() => {
    if (!visible || Platform.OS === 'web') return;

    let mounted = true;
    Battery.isLowPowerModeEnabledAsync()
      .then((enabled) => {
        if (mounted) setLowPowerMode(Boolean(enabled));
      })
      .catch(() => {});

    let sub: { remove: () => void } | null = null;
    try {
      sub = Battery.addLowPowerModeListener(({ lowPowerMode: enabled }) => {
        if (mounted) setLowPowerMode(Boolean(enabled));
      });
    } catch {
      // Ignore if listener is unsupported on device
    }

    return () => {
      mounted = false;
      sub?.remove();
    };
  }, [visible]);

  // Sync hardware screen brightness with Zen Mode dim/wake state & dimLevel preset
  useEffect(() => {
    if (!visible) {
      restoreAodBrightness(true);
      return;
    }

    captureBaselineBrightness();

    if (isDimmed && !isAwake && appActive) {
      applyAodHardwareDim(aod.dimLevel);
    } else {
      restoreAodBrightness(false);
    }
  }, [visible, isDimmed, isAwake, appActive, aod.dimLevel]);

  // Track foreground/background state
  useEffect(() => {
    if (!visible || Platform.OS === 'web') return;

    setAppActive(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', (nextState) => {
      const active = nextState === 'active';
      setAppActive(active);
      if (!active) {
        restoreAodBrightness(false);
      }
    });

    return () => {
      sub.remove();
    };
  }, [visible]);

  // Safety net: always restore brightness on unmount
  useEffect(() => {
    return () => {
      restoreAodBrightness(true);
    };
  }, []);

  // Auto-dim on open & reset on close
  useEffect(() => {
    if (!visible) {
      clearDimTimer();
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      setIsAwake(false);
      setIsDimmed(false);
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
      setCustomizeOpen(true);
      setIsAwake(false);
      setIsDimmed(true);
      dimAnim.setValue(1);
      controlsOpacity.setValue(0);
      return;
    }

    dimAnim.setValue(0);
    controlsOpacity.setValue(0);
    setIsAwake(false);
    setIsDimmed(false);

    dimTimerRef.current = setTimeout(() => {
      enterAodDim(1250);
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

  // Throttled wall clock: 1s ticks only when seconds or live sweep are visible; minute-boundary otherwise
  const needsSecondTicks =
    !showingTimer &&
    (aod.showSeconds ||
      (!conservePower &&
        (aod.styleId === 'minimal' ||
          aod.styleId === 'halo_ring' ||
          aod.styleId === 'analog_minimal' ||
          aod.styleId === 'radial_arc' ||
          aod.styleId === 'polar_clock' ||
          aod.styleId === 'side_rail')));

  useEffect(() => {
    if (!visible || !appActive) return;

    setNow(new Date());

    if (needsSecondTicks) {
      const id = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(id);
    }

    let minuteInterval: ReturnType<typeof setInterval> | null = null;
    const msUntilNextMinute = 60000 - (Date.now() % 60000) + 50;

    const alignTimeout = setTimeout(() => {
      setNow(new Date());
      minuteInterval = setInterval(() => setNow(new Date()), 60000);
    }, msUntilNextMinute);

    return () => {
      clearTimeout(alignTimeout);
      if (minuteInterval) clearInterval(minuteInterval);
    };
  }, [visible, appActive, needsSecondTicks]);

  // Subtle OLED pixel shift
  useEffect(() => {
    if (!visible || !appActive || !aod.oledShift || customizeOpen) {
      shiftX.setValue(0);
      shiftY.setValue(0);
      return;
    }
    const offsets = [
      { x: 0, y: 0 },
      { x: 5, y: -5 },
      { x: -5, y: -4 },
      { x: 4, y: 5 },
      { x: -5, y: 4 },
    ];
    let idx = 0;

    const shiftIntervalMs = lowPowerMode ? 90000 : 60000;
    const id = setInterval(() => {
      idx = (idx + 1) % offsets.length;
      Animated.parallel([
        Animated.timing(shiftX, {
          toValue: offsets[idx].x,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(shiftY, {
          toValue: offsets[idx].y,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ]).start();
    }, shiftIntervalMs);

    return () => clearInterval(id);
  }, [visible, appActive, aod.oledShift, customizeOpen, lowPowerMode, shiftX, shiftY]);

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
    setCustomizeOpen(true);
    enterAodDim(260);
  };

  const closeCustomizer = () => {
    haptics.tick();
    setCustomizeOpen(false);
    enterAodDim(450);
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
      enterAodDim(450);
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
    if (!customizeOpen) scheduleAutoDim();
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
    : activeTracks.length === 1
      ? activeTracks[0].name
      : activeTracks.length > 1
        ? `${activeTracks.length} Sound Layers`
        : 'Quiet Space';

  const layerSummary = useMemo(() => {
    if (activeTracks.length === 0) return null;
    const names = activeTracks.slice(0, 2).map((t) => t.name);
    const extra = activeTracks.length > 2 ? ` +${activeTracks.length - 2}` : '';
    return `${names.join(' · ')}${extra}`;
  }, [activeTracks]);

  const clockColor =
    aod.accentTint || aod.styleId === 'neon_pulse' ? primaryAccent : '#f4f4f5';

  const calibratedDim = Math.max(0.4, Math.min(0.92, aod.dimLevel));
  const aodClockOpacity = dimAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.98, calibratedDim],
  });

  const aodMetaOpacity = dimAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, Math.max(0.32, calibratedDim * 0.78)],
  });

  const stageWidth = isLandscape ? height : width;
  const stageHeight = isLandscape ? width : height;

  const portraitSheetH = Math.max(300, Math.round(stageHeight * 0.56));
  const landscapeDrawerW = Math.max(264, Math.min(Math.round(stageWidth * 0.46), 370));

  const portraitPreviewH = Math.max(150, stageHeight - portraitSheetH);
  const landscapeLeftPad = Math.max(insets.bottom, 20);
  const landscapePreviewW = Math.max(180, stageWidth - landscapeDrawerW);

  const isLandscapeCustomizing = customizeOpen && isLandscape;

  // Use side-by-side StandBy Desk layout in landscape for circular & stacked faces
  const useLandscapeSplit =
    isLandscape &&
    !customizeOpen &&
    (aod.styleId === 'halo_ring' ||
      aod.styleId === 'astral_dot' ||
      aod.styleId === 'stacked' ||
      aod.styleId === 'vertical_stack' ||
      aod.styleId === 'zen_circle' ||
      aod.styleId === 'analog_minimal' ||
      aod.styleId === 'radial_arc' ||
      aod.styleId === 'radar_sweep' ||
      aod.styleId === 'polar_clock');

  const clockMaxWidth = isLandscapeCustomizing
    ? Math.max(160, landscapePreviewW - landscapeLeftPad - 28)
    : customizeOpen
      ? Math.min(stageWidth - 44, 360)
      : useLandscapeSplit
        ? Math.min(stageWidth * 0.46, 300)
        : isLandscape
          ? Math.min(stageWidth - 96, 560)
          : Math.min(stageWidth - 44, 460);

  const clockMaxHeight = isLandscapeCustomizing
    ? Math.max(120, stageHeight - 96)
    : customizeOpen
      ? Math.max(115, portraitPreviewH - Math.max(insets.top, 16) - 68)
      : isLandscape
        ? Math.max(150, stageHeight - 132)
        : Math.min(stageHeight * 0.46, 320);

  const renderInfoBlock = (align: 'center' | 'left') => (
    <Animated.View
      style={[
        styles.metaWrap,
        align === 'left' && styles.metaWrapLeft,
        { opacity: aodMetaOpacity },
      ]}
    >
      {(aod.showSceneName || showingTimer) && (
        <View style={[styles.aodHeaderRow, align === 'left' && { justifyContent: 'flex-start' }]}>
          {showingTimer && activeTimerKind === 'pomodoro' ? (
            pomoPhase === 'work' ? (
              <Timer size={12} color={primaryAccent} />
            ) : (
              <Coffee size={12} color={primaryAccent} />
            )
          ) : showingTimer && activeTimerKind === 'sleep' ? (
            <Moon size={12} color={primaryAccent} />
          ) : (
            <View
              style={[
                styles.liveDot,
                { backgroundColor: isPlaying ? primaryAccent : '#52525b' },
              ]}
            />
          )}
          <AppText variant="eyebrow" weight="bold" color="#d4d4d8" style={styles.aodLabel}>
            {showingTimer
              ? activeTimerKind === 'pomodoro'
                ? pomoPhase === 'work'
                  ? 'FOCUS SESSION'
                  : 'BREAK TIME'
                : 'SLEEP TIMER'
              : aod.styleId === 'cyber_matrix'
                ? `[ ${sceneLabel.toUpperCase()} ]`
                : sceneLabel.toUpperCase()}
          </AppText>
        </View>
      )}

      {aod.showDate && (
        <AppText variant="body" weight="medium" color="#a1a1aa" style={styles.dateLine}>
          {aod.styleId === 'cyber_matrix'
            ? `// ${formatDateLine(now).toUpperCase()}`
            : formatDateLine(now)}
        </AppText>
      )}

      {showingTimer && (
        <View style={[styles.progressTrack, align === 'left' && { maxWidth: 180 }]}>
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
      )}

      {!showingTimer && hasActiveTimer && !customizeOpen && (
        <View style={styles.bgTimerPill}>
          {activeTimerKind === 'pomodoro' ? (
            <Timer size={11} color={primaryAccent} />
          ) : (
            <Moon size={11} color={primaryAccent} />
          )}
          <AppText variant="numeric" color={primaryAccent} style={{ fontSize: 11 }}>
            {timerFormatted}
          </AppText>
        </View>
      )}

      {!customizeOpen && aod.showSceneName && (
        <View style={styles.subInfoRow}>
          {!isPlaying ? (
            <AppText variant="caption" weight="medium" color="#71717a" style={styles.pausedTag}>
              PAUSED
            </AppText>
          ) : layerSummary && activePreset ? (
            <>
              <Headphones size={11} color="#71717a" />
              <AppText variant="caption" color="#71717a" style={{ fontSize: 11 }} numberOfLines={1}>
                {layerSummary}
              </AppText>
            </>
          ) : null}
        </View>
      )}
    </Animated.View>
  );

  const renderStackedPreview = () => (
    <>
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
          ) : (
            <View
              style={[
                styles.liveDot,
                { backgroundColor: isPlaying ? primaryAccent : '#52525b' },
              ]}
            />
          )}
          <AppText variant="eyebrow" weight="bold" color="#d4d4d8" style={styles.aodLabel}>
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
            isWide={isWide || (isLandscape && !customizeOpen)}
            isLandscape={isLandscape}
            maxWidth={clockMaxWidth}
            maxHeight={clockMaxHeight}
            conservePower={conservePower}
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
        ) : (
          <View style={styles.inlineFooterRow}>
            {aod.showDate && (
              <AppText variant="body" weight="medium" color="#a1a1aa" style={styles.dateLine}>
                {aod.styleId === 'cyber_matrix'
                  ? `// ${formatDateLine(now).toUpperCase()}`
                  : formatDateLine(now)}
              </AppText>
            )}
            {hasActiveTimer && !customizeOpen && (
              <View style={styles.bgTimerPill}>
                {activeTimerKind === 'pomodoro' ? (
                  <Timer size={10} color={primaryAccent} />
                ) : (
                  <Moon size={10} color={primaryAccent} />
                )}
                <AppText variant="numeric" color={primaryAccent} style={{ fontSize: 11 }}>
                  {timerFormatted}
                </AppText>
              </View>
            )}
          </View>
        )}

        {!customizeOpen && (
          <View style={styles.subInfoRow}>
            {!isPlaying ? (
              <AppText variant="caption" weight="medium" color="#71717a" style={styles.pausedTag}>
                PAUSED
              </AppText>
            ) : aod.showSceneName && layerSummary && activePreset ? (
              <>
                <Headphones size={11} color="#71717a" />
                <AppText
                  variant="caption"
                  color="#71717a"
                  style={{ fontSize: 11 }}
                  numberOfLines={1}
                >
                  {layerSummary}
                </AppText>
              </>
            ) : null}
          </View>
        )}
      </Animated.View>
    </>
  );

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
      <View
        style={styles.root}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (w > 0 && h > 0) {
            setModalSize((prev) =>
              Math.abs(prev.width - w) > 1 || Math.abs(prev.height - h) > 1
                ? { width: w, height: h }
                : prev
            );
          }
        }}
      >
        <StatusBar hidden={visible} barStyle="light-content" backgroundColor="#000000" />

        {/* Rotatable Stage Container */}
        <View
          style={[
            styles.stageContainer,
            isLandscapeCustomizing
              ? {
                  width: stageWidth,
                  height: stageHeight,
                  flexDirection: 'row',
                  alignItems: 'stretch',
                  justifyContent: 'space-between',
                  padding: 0,
                  transform: [{ rotate: '90deg' }],
                }
              : {
                  width: stageWidth,
                  height: stageHeight,
                  paddingTop: customizeOpen
                    ? Math.max(insets.top, 14)
                    : isLandscape
                      ? 14
                      : Math.max(insets.top, 18),
                  paddingBottom: customizeOpen
                    ? 0
                    : isLandscape
                      ? 14
                      : Math.max(insets.bottom, 22),
                  paddingLeft: isLandscape ? Math.max(insets.bottom, 22) : 20,
                  paddingRight: isLandscape ? Math.max(insets.top, 22) : 20,
                  transform: [{ rotate: isLandscape ? '90deg' : '0deg' }],
                },
          ]}
        >
          {/* Neon Glow Pro Subtle Edge Frame */}
          {aod.styleId === 'neon_pulse' && (
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  borderWidth: 1.5,
                  borderRadius: 34,
                  borderColor: primaryAccent,
                  opacity: dimAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.42, Math.max(0.2, calibratedDim * 0.42)],
                  }),
                },
              ]}
            />
          )}

          {isLandscapeCustomizing ? (
            /* TRUE 2-PANE LANDSCAPE CUSTOMIZER */
            <>
              <View
                style={[
                  styles.landscapeCustomLeftPane,
                  { paddingLeft: landscapeLeftPad, paddingRight: 16 },
                ]}
              >
                <Pressable style={StyleSheet.absoluteFill} onPress={closeCustomizer} />
                <View style={styles.landscapePreviewCenter} pointerEvents="box-none">
                  {renderStackedPreview()}
                </View>

                {unlockNotice && (
                  <View style={[styles.unlockToast, { top: 14 }]}>
                    <Crown size={14} color="#FACC15" />
                    <AppText variant="caption" weight="bold" color="#ffffff">
                      Unlock Pro AODs in Settings
                    </AppText>
                  </View>
                )}
              </View>

              <AodCustomizerModal
                visible={customizeOpen}
                asOverlay
                isLandscape
                onToggleLandscape={toggleLandscape}
                viewportWidth={stageWidth}
                viewportHeight={stageHeight}
                onClose={closeCustomizer}
                onRequestUnlock={handleProUnlockNotice}
              />
            </>
          ) : (
            /* PORTRAIT (NORMAL & CUSTOMIZING) + LANDSCAPE NORMAL */
            <>
              <Pressable style={StyleSheet.absoluteFill} onPress={handleBackdropTap} />

              <View
                style={[
                  styles.inner,
                  isLandscape && styles.innerLandscape,
                  customizeOpen && { justifyContent: 'flex-start' },
                ]}
                pointerEvents="box-none"
              >
                {!customizeOpen && (
                  <Animated.View
                    style={[styles.topBar, { opacity: controlsOpacity }]}
                    pointerEvents={isAwake ? 'box-none' : 'none'}
                  >
                    <AppText variant="caption" weight="medium" color="#71717a">
                      {lowPowerMode
                        ? 'Battery Saver active'
                        : hasActiveTimer
                          ? 'Tap clock to switch view'
                          : 'Tap anywhere to dim'}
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
                        <RotateCw size={16} color={isLandscape ? primaryAccent : '#e2e8f0'} />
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
                )}

                <Animated.View
                  pointerEvents="box-none"
                  style={[
                    styles.centerStage,
                    useLandscapeSplit && styles.centerStageLandscapeSplit,
                    customizeOpen && {
                      flex: 0,
                      height: Math.max(140, portraitPreviewH - Math.max(insets.top, 14)),
                      justifyContent: 'center',
                    },
                    { transform: [{ translateX: shiftX }, { translateY: shiftY }] },
                  ]}
                >
                  {useLandscapeSplit ? (
                    <>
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
                            isWide={true}
                            isLandscape={true}
                            maxWidth={clockMaxWidth}
                            maxHeight={clockMaxHeight}
                            conservePower={conservePower}
                          />
                        </Animated.View>
                      </Pressable>

                      <View style={styles.landscapeInfoCol}>{renderInfoBlock('left')}</View>
                    </>
                  ) : (
                    renderStackedPreview()
                  )}
                </Animated.View>

                {!customizeOpen && (
                  <Animated.View
                    style={[
                      styles.bottomControls,
                      isLandscape && styles.bottomControlsLandscape,
                      { opacity: controlsOpacity },
                    ]}
                    pointerEvents={isAwake ? 'box-none' : 'none'}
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
                          <Pause size={isLandscape ? 18 : 22} color="#0D0D0F" fill="#0D0D0F" />
                        ) : (
                          <Play
                            size={isLandscape ? 18 : 22}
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
                )}
              </View>

              {unlockNotice && (
                <View
                  style={[
                    styles.unlockToast,
                    { top: isLandscape ? 14 : Math.max(insets.top, 16) + 8 },
                  ]}
                >
                  <Crown size={14} color="#FACC15" />
                  <AppText variant="caption" weight="bold" color="#ffffff">
                    Unlock Pro AODs with a Supporter Code in Settings
                  </AppText>
                </View>
              )}

              {/* Portrait bottom-sheet Customizer */}
              <AodCustomizerModal
                visible={customizeOpen}
                asOverlay
                isLandscape={false}
                onToggleLandscape={toggleLandscape}
                viewportWidth={stageWidth}
                viewportHeight={stageHeight}
                onClose={closeCustomizer}
                onRequestUnlock={handleProUnlockNotice}
              />
            </>
          )}
        </View>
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
  landscapeCustomLeftPane: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  landscapePreviewCenter: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    justifyContent: 'space-between',
  },
  innerLandscape: {
    maxWidth: 860,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
    zIndex: 10,
  },
  topBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
  centerStageLandscapeSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
  },
  landscapeInfoCol: {
    maxWidth: 260,
    justifyContent: 'center',
  },
  aodHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  aodLabel: {
    fontSize: 11,
    letterSpacing: 2.2,
  },
  clockPressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  styleDivider: {
    width: 56,
    height: 1.5,
    borderRadius: 99,
    marginVertical: 2,
  },
  metaWrap: {
    alignItems: 'center',
    gap: 7,
    width: '100%',
    maxWidth: 260,
  },
  metaWrapLeft: {
    alignItems: 'flex-start',
    gap: 9,
  },
  inlineFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bgTimerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  subInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 16,
  },
  dateLine: {
    fontSize: 13.5,
    letterSpacing: 0.4,
  },
  pausedTag: {
    fontSize: 10,
    letterSpacing: 1.6,
  },
  progressTrack: {
    width: '100%',
    maxWidth: 200,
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
    gap: 12,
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
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOrbCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  pomoTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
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
    paddingVertical: 8,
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
    elevation: 30,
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