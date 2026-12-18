import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Clock,
  Coffee,
  Eye,
  EyeOff,
  Minimize2,
  Moon,
  Pause,
  Play,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { formatTime } from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { EqualizerBars, TactileFader } from './TactileFader';
import { AppText } from './AppText';
import { haptics } from '../utils/haptics';

interface ZenFocusModalProps {
  visible: boolean;
  onClose: () => void;
}

type DisplayMode = 'auto' | 'clock' | 'timer';

interface StarSpec {
  id: number;
  xPct: number;
  yPct: number;
  size: number;
  duration: number;
  delay: number;
  driftY: number;
  useAccent: boolean;
}

const STAR_SPECS: StarSpec[] = [
  { id: 0, xPct: 12, yPct: 18, size: 3, duration: 5200, delay: 0, driftY: -22, useAccent: true },
  { id: 1, xPct: 84, yPct: 14, size: 2.5, duration: 6400, delay: 900, driftY: -18, useAccent: false },
  { id: 2, xPct: 26, yPct: 32, size: 2, duration: 4800, delay: 400, driftY: -26, useAccent: false },
  { id: 3, xPct: 74, yPct: 28, size: 3.5, duration: 5800, delay: 1400, driftY: -20, useAccent: true },
  { id: 4, xPct: 8, yPct: 54, size: 2.5, duration: 6800, delay: 300, driftY: -24, useAccent: false },
  { id: 5, xPct: 91, yPct: 48, size: 3, duration: 5400, delay: 1800, driftY: -19, useAccent: true },
  { id: 6, xPct: 19, yPct: 72, size: 3.5, duration: 6100, delay: 700, driftY: -25, useAccent: true },
  { id: 7, xPct: 82, yPct: 68, size: 2, duration: 4900, delay: 1100, driftY: -16, useAccent: false },
  { id: 8, xPct: 42, yPct: 16, size: 2, duration: 7000, delay: 1600, driftY: -20, useAccent: false },
  { id: 9, xPct: 62, yPct: 82, size: 3, duration: 5600, delay: 500, driftY: -22, useAccent: true },
  { id: 10, xPct: 34, yPct: 86, size: 2.5, duration: 6300, delay: 1200, driftY: -18, useAccent: false },
  { id: 11, xPct: 55, yPct: 22, size: 2.5, duration: 5900, delay: 200, driftY: -24, useAccent: false },
  { id: 12, xPct: 15, yPct: 40, size: 2, duration: 6600, delay: 1500, driftY: -18, useAccent: false },
  { id: 13, xPct: 88, yPct: 78, size: 3, duration: 5300, delay: 800, driftY: -22, useAccent: true },
];

function formatWallClock(date: Date) {
  const h = date.getHours();
  const m = date.getMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDateLine(date: Date) {
  return date.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function centeredRingBox(size: number, containerSize: number) {
  const offset = (containerSize - size) / 2;
  return {
    position: 'absolute' as const,
    width: size,
    height: size,
    borderRadius: size / 2,
    top: offset,
    left: offset,
  };
}

/** Single twinkling, drifting star mote */
function AmbientStar({
  spec,
  accent,
  active,
  screenWidth,
  screenHeight,
}: {
  spec: StarSpec;
  accent: string;
  active: boolean;
  screenWidth: number;
  screenHeight: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(spec.delay),
        Animated.timing(anim, {
          toValue: 1,
          duration: active ? spec.duration : spec.duration * 1.4,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: active ? spec.duration : spec.duration * 1.4,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim, active, spec.delay, spec.duration]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (spec.xPct / 100) * screenWidth,
        top: (spec.yPct / 100) * screenHeight,
        width: spec.size,
        height: spec.size,
        borderRadius: spec.size / 2,
        backgroundColor: spec.useAccent ? accent : '#ffffff',
        opacity: anim.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0.1, active ? 0.72 : 0.35, 0.1],
        }),
        transform: [
          {
            translateY: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, spec.driftY],
            }),
          },
          {
            scale: anim.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0.7, 1.35, 0.7],
            }),
          },
        ],
      }}
    />
  );
}

export function ZenFocusModal({ visible, onClose }: ZenFocusModalProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 620;

  const {
    isPlaying,
    masterVol,
    mix,
    activeTracks,
    activePreset,
    dominantAccent,
    theme,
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
  const [minimalUi, setMinimalUi] = useState(false);

  const hasActiveTimer = pomoRunning || sleepSecondsLeft !== null;
  const isAnimated = visible && (isPlaying || hasActiveTimer);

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

  const secondaryAccent = useMemo(() => {
    const sorted = [...activeTracks].sort((a, b) => (mix[b.id] ?? 0) - (mix[a.id] ?? 0));
    return sorted[1]?.accent ?? theme.accent;
  }, [activeTracks, mix, theme.accent]);

  useEffect(() => {
    if (!visible) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setMinimalUi(false);
      setDisplayMode('auto');
    }
  }, [visible]);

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
        onClose();
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose, togglePlay]);

  const orbitOuter = useRef(new Animated.Value(0)).current;
  const orbitMid = useRef(new Animated.Value(0)).current;
  const orbitInner = useRef(new Animated.Value(0)).current;
  const rippleOne = useRef(new Animated.Value(0)).current;
  const rippleTwo = useRef(new Animated.Value(0)).current;
  const breatheAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    const useNative = Platform.OS !== 'web';

    orbitOuter.setValue(0);
    orbitMid.setValue(0);
    orbitInner.setValue(0);

    const outerLoop = Animated.loop(
      Animated.timing(orbitOuter, {
        toValue: 1,
        duration: isAnimated ? 26000 : 48000,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const midLoop = Animated.loop(
      Animated.timing(orbitMid, {
        toValue: 1,
        duration: isAnimated ? 19000 : 36000,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const innerLoop = Animated.loop(
      Animated.timing(orbitInner, {
        toValue: 1,
        duration: isAnimated ? 14000 : 28000,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    outerLoop.start();
    midLoop.start();
    innerLoop.start();

    return () => {
      outerLoop.stop();
      midLoop.stop();
      innerLoop.stop();
    };
  }, [visible, isAnimated, orbitOuter, orbitMid, orbitInner]);

  useEffect(() => {
    const useNative = Platform.OS !== 'web';

    if (!isAnimated) {
      rippleOne.stopAnimation();
      rippleTwo.stopAnimation();
      breatheAnim.stopAnimation();
      rippleOne.setValue(0);
      rippleTwo.setValue(0);
      Animated.timing(breatheAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: useNative,
      }).start();
      return;
    }

    const r1Loop = Animated.loop(
      Animated.timing(rippleOne, {
        toValue: 1,
        duration: 4600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      })
    );

    const r2Loop = Animated.loop(
      Animated.sequence([
        Animated.delay(2300),
        Animated.timing(rippleTwo, {
          toValue: 1,
          duration: 4600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ])
    );

    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breatheAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(breatheAnim, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    r1Loop.start();
    r2Loop.start();
    breatheLoop.start();

    return () => {
      r1Loop.stop();
      r2Loop.stop();
      breatheLoop.stop();
    };
  }, [isAnimated, rippleOne, rippleTwo, breatheAnim]);

  const cycleDisplayMode = () => {
    if (!hasActiveTimer) return;
    haptics.tick();
    setDisplayMode((prev) => (prev === 'clock' ? 'timer' : 'clock'));
  };

  const heroTime = showingTimer
    ? activeTimerKind === 'pomodoro'
      ? formatTime(pomoSecondsLeft)
      : formatTime(sleepSecondsLeft ?? 0)
    : formatWallClock(now);

  const timerProgress =
    activeTimerKind === 'pomodoro'
      ? pomoProgress
      : activeTimerKind === 'sleep'
      ? sleepProgress
      : 0;

  const ringBaseSize = isWide ? 380 : Math.min(320, Math.floor(width - 44));
  const rippleSize = Math.round(ringBaseSize * 0.72);
  const midRingSize = Math.round(ringBaseSize * 0.8);
  const innerRingSize = Math.round(ringBaseSize * 0.62);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.root,
          {
            width,
            height,
            backgroundColor: theme.bg,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 26),
          },
        ]}
      >
        <StatusBar barStyle="light-content" backgroundColor={theme.bg} />

        {/* Ambient Drifting Starfield */}
        <View pointerEvents="none" style={[styles.starfield, { width, height }]}>
          {STAR_SPECS.map((spec) => (
            <AmbientStar
              key={spec.id}
              spec={spec}
              accent={spec.id % 2 === 0 ? primaryAccent : secondaryAccent}
              active={isAnimated}
              screenWidth={width}
              screenHeight={height}
            />
          ))}
        </View>

        <View style={styles.inner}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: `${primaryAccent}1c`,
                  borderColor: `${primaryAccent}44`,
                  opacity: minimalUi ? 0.45 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isPlaying || hasActiveTimer ? primaryAccent : '#64748b' },
                ]}
              />
              {showingTimer && activeTimerKind === 'pomodoro' ? (
                pomoPhase === 'work' ? (
                  <Timer size={12} color={primaryAccent} />
                ) : (
                  <Coffee size={12} color={primaryAccent} />
                )
              ) : showingTimer && activeTimerKind === 'sleep' ? (
                <Moon size={12} color={primaryAccent} />
              ) : (
                <Clock size={12} color={primaryAccent} />
              )}
              <AppText
                variant="eyebrow"
                weight="extraBold"
                color={primaryAccent}
                style={styles.statusText}
              >
                {showingTimer
                  ? activeTimerKind === 'pomodoro'
                    ? pomoPhase === 'work'
                      ? 'FOCUS TIMER'
                      : 'SHORT BREAK'
                    : 'SLEEP TIMER'
                  : 'ZEN MODE'}
              </AppText>
            </View>

            <View style={styles.topBtns}>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setMinimalUi((v) => !v);
                }}
                style={({ pressed }) => [
                  styles.iconCircle,
                  { backgroundColor: theme.card },
                  pressed && { opacity: 0.75 },
                ]}
                accessibilityLabel={minimalUi ? 'Show controls' : 'Hide controls'}
              >
                {minimalUi ? (
                  <Eye size={17} color={primaryAccent} />
                ) : (
                  <EyeOff size={17} color="#94a3b8" />
                )}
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
          </View>

          {/* Centerpiece Clock + Astrolabe locked together */}
          <View style={styles.centerStage}>
            <View
              style={[
                styles.astrolabeStage,
                { width: ringBaseSize, height: ringBaseSize },
              ]}
            >
              {/* Expanding Ripple 1 */}
              <Animated.View
                pointerEvents="none"
                style={[
                  centeredRingBox(rippleSize, ringBaseSize),
                  styles.rippleRing,
                  {
                    borderColor: primaryAccent,
                    opacity: rippleOne.interpolate({
                      inputRange: [0, 0.25, 1],
                      outputRange: [0, 0.32, 0],
                    }),
                    transform: [
                      {
                        scale: rippleOne.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.82, 1.68],
                        }),
                      },
                    ],
                  },
                ]}
              />

              {/* Expanding Ripple 2 (staggered) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  centeredRingBox(rippleSize, ringBaseSize),
                  styles.rippleRing,
                  {
                    borderColor: secondaryAccent,
                    opacity: rippleTwo.interpolate({
                      inputRange: [0, 0.25, 1],
                      outputRange: [0, 0.24, 0],
                    }),
                    transform: [
                      {
                        scale: rippleTwo.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.82, 1.68],
                        }),
                      },
                    ],
                  },
                ]}
              />

              {/* Outer Orbital Ring (Clockwise) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  centeredRingBox(ringBaseSize, ringBaseSize),
                  styles.orbitRing,
                  {
                    borderColor: `${primaryAccent}28`,
                    transform: [
                      {
                        rotate: orbitOuter.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View
                  style={[
                    styles.satelliteDot,
                    {
                      top: -4,
                      left: ringBaseSize / 2 - 4,
                      backgroundColor: primaryAccent,
                      shadowColor: primaryAccent,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.satelliteSmall,
                    {
                      bottom: -2.5,
                      left: ringBaseSize / 2 - 2.5,
                      backgroundColor: `${primaryAccent}99`,
                    },
                  ]}
                />
              </Animated.View>

              {/* Middle Orbital Ring (Counter-Clockwise) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  centeredRingBox(midRingSize, ringBaseSize),
                  styles.orbitRing,
                  {
                    borderColor: `${secondaryAccent}2A`,
                    borderStyle: 'dashed',
                    transform: [
                      {
                        rotate: orbitMid.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['360deg', '0deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View
                  style={[
                    styles.satelliteDot,
                    {
                      right: -4,
                      top: midRingSize / 2 - 4,
                      backgroundColor: secondaryAccent,
                      shadowColor: secondaryAccent,
                    },
                  ]}
                />
              </Animated.View>

              {/* Inner Orbital Ring (Clockwise) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  centeredRingBox(innerRingSize, ringBaseSize),
                  styles.orbitRing,
                  {
                    borderColor: 'rgba(255,255,255,0.09)',
                    transform: [
                      {
                        rotate: orbitInner.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View
                  style={[
                    styles.satelliteSmall,
                    {
                      left: -2.5,
                      top: innerRingSize / 2 - 2.5,
                      backgroundColor: '#ffffff',
                    },
                  ]}
                />
              </Animated.View>

              {/* Clock & Scene Readout Centered Inside the Rings */}
              <View style={styles.clockOverlayContent}>
                <View style={styles.sceneIdentity}>
                  <EqualizerBars active={isPlaying} color={primaryAccent} />
                  <AppText variant="h3" color="#e2e8f0" numberOfLines={1}>
                    {activePreset
                      ? activePreset.name
                      : activeTracks.length > 0
                      ? 'Custom Atmosphere'
                      : 'Quiet Space'}
                  </AppText>
                </View>

                <Pressable
                  onPress={cycleDisplayMode}
                  disabled={!hasActiveTimer}
                  style={styles.clockPressable}
                >
                  <AppText
                    variant="display"
                    color="#ffffff"
                    style={[styles.heroClock, isWide && styles.heroClockWide]}
                  >
                    {heroTime}
                  </AppText>
                </Pressable>

                {showingTimer ? (
                  <View style={styles.timerMetaWrap}>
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
                    <AppText
                      variant="caption"
                      weight="medium"
                      color="#94a3b8"
                      style={styles.subCaption}
                    >
                      Tap time to view live clock ·{' '}
                      {activeTimerKind === 'pomodoro'
                        ? pomoPhase === 'work'
                          ? 'Stay in the flow'
                          : 'Rest your eyes'
                        : 'Gentle fade at zero'}
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.clockMetaWrap}>
                    <AppText
                      variant="body"
                      weight="semiBold"
                      color="#cbd5e1"
                      style={styles.dateLine}
                    >
                      {formatDateLine(now)}
                    </AppText>
                    {activeTracks.length > 0 && (
                      <AppText
                        variant="caption"
                        weight="medium"
                        color="#94a3b8"
                        style={styles.subCaption}
                        numberOfLines={1}
                      >
                        {activeTracks.map((t) => t.name).join(' · ')}
                      </AppText>
                    )}
                    {hasActiveTimer && (
                      <Pressable onPress={cycleDisplayMode} style={styles.switchHintPill}>
                        <AppText
                          variant="caption"
                          weight="bold"
                          color={primaryAccent}
                          style={styles.switchHintText}
                        >
                          Tap clock to show active timer
                        </AppText>
                      </Pressable>
                    )}
                  </View>
                )}

                {activeTracks.length > 0 && (
                  <View style={styles.spectrumBar}>
                    {activeTracks.map((t) => (
                      <View
                        key={t.id}
                        style={[
                          styles.spectrumSeg,
                          {
                            flex: Math.max(0.08, mix[t.id] ?? 0.08),
                            backgroundColor: t.accent,
                            opacity: isPlaying ? 0.9 : 0.35,
                          },
                        ]}
                      />
                    ))}
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Bottom Minimal Controls */}
          <View style={[styles.bottomControls, minimalUi && styles.controlsDimmed]}>
            <View style={styles.playCluster}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.playHalo,
                  {
                    backgroundColor: `${primaryAccent}28`,
                    transform: [
                      {
                        scale: breatheAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.26],
                        }),
                      },
                    ],
                    opacity: isPlaying ? 1 : 0,
                  },
                ]}
              />
              <Pressable
                onPress={() => {
                  haptics.light();
                  togglePlay();
                }}
                style={({ pressed }) => [
                  styles.playOrb,
                  { backgroundColor: primaryAccent },
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
                accessibilityLabel={isPlaying ? 'Pause soundscape' : 'Play soundscape'}
              >
                {isPlaying ? (
                  <Pause size={26} color="#0D0D0F" fill="#0D0D0F" />
                ) : (
                  <Play size={26} color="#0D0D0F" fill="#0D0D0F" style={{ marginLeft: 3 }} />
                )}
              </Pressable>
            </View>

            {showingTimer && activeTimerKind === 'pomodoro' && !minimalUi && (
              <Pressable
                onPress={() => {
                  haptics.tick();
                  togglePomo();
                }}
                style={[styles.pomoTogglePill, { backgroundColor: theme.card }]}
              >
                <Timer size={13} color={primaryAccent} />
                <AppText variant="caption" weight="bold" color="#cbd5e1">
                  {pomoRunning ? 'Pause Pomodoro' : 'Resume Pomodoro'}
                </AppText>
              </Pressable>
            )}

            {!minimalUi && (
              <View style={[styles.volumeDock, { backgroundColor: theme.card }]}>
                <Pressable
                  onPress={() => {
                    haptics.tick();
                    setMasterVolume(masterVol === 0 ? 0.85 : 0);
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
                    height={26}
                    onChange={setMasterVolume}
                    accessibilityLabel="Master volume"
                  />
                </View>
                <AppText variant="numeric" color="#94a3b8" style={styles.volPct}>
                  {Math.round(masterVol * 100)}%
                </AppText>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
  },
  starfield: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    zIndex: 10,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 99 },
  statusText: {
    fontSize: 10,
    letterSpacing: 1.2,
  },
  topBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Center Stage + Locked Astrolabe
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  astrolabeStage: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  rippleRing: {
    borderWidth: 1.25,
  },
  orbitRing: {
    borderWidth: 1,
  },
  satelliteDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  satelliteSmall: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  clockOverlayContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 12,
    width: '100%',
    zIndex: 4,
  },
  sceneIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  clockPressable: {
    alignItems: 'center',
  },
  heroClock: {
    fontSize: 74,
    letterSpacing: -3.5,
  },
  heroClockWide: {
    fontSize: 96,
    letterSpacing: -4,
  },
  timerMetaWrap: {
    width: '100%',
    maxWidth: 260,
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 99 },
  clockMetaWrap: {
    alignItems: 'center',
    gap: 6,
  },
  dateLine: {
    fontSize: 14,
  },
  subCaption: {
    textAlign: 'center',
  },
  switchHintPill: {
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  switchHintText: {
    fontSize: 11,
  },
  spectrumBar: {
    marginTop: 6,
    width: '100%',
    maxWidth: 200,
    height: 5,
    borderRadius: 99,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  spectrumSeg: { height: '100%', borderRadius: 99 },

  // Bottom Controls
  bottomControls: {
    alignItems: 'center',
    gap: 18,
    zIndex: 10,
  },
  controlsDimmed: {
    opacity: 0.3,
  },
  playCluster: {
    width: 86,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playHalo: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 86,
    height: 86,
    borderRadius: 43,
  },
  playOrb: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  pomoTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  volumeDock: {
    width: '100%',
    maxWidth: 380,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  volPct: {
    fontSize: 12,
    width: 36,
    textAlign: 'right',
  },
});