import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Coffee,
  Crown,
  Headphones,
  Lock,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { TRACKS } from '../audio/mixerEngine';
import { formatTime, renderTrackIcon, type BreakBehavior } from '../constants/mixerData';
import { POMO_PRESETS, useMixer, type PomoPreset } from '../context/MixerContext';
import { AppText } from '../components/AppText';
import { useT, type TranslationKey } from '../i18n';
import { haptics } from '../utils/haptics';

const BREAK_OPTIONS: { id: BreakBehavior; labelKey: TranslationKey }[] = [
  { id: 'duck', labelKey: 'focus.breakDuck' },
  { id: 'pause', labelKey: 'focus.breakPause' },
  { id: 'keep', labelKey: 'focus.breakKeep' },
];

const SLEEP_DURATIONS = [15, 30, 45, 60, 90];
const DIAL_TICKS = 41;

const POMO_MIN = 5;
const POMO_MAX = 90;
const SLEEP_MIN = 5;
const SLEEP_MAX = 120;
const STEP_MIN = 5;

function formatEndClock(minutesFromNow: number, bcp47: string): string {
  const target = new Date(Date.now() + Math.max(1, minutesFromNow) * 60 * 1000);
  try {
    return target.toLocaleTimeString(bcp47, { hour: 'numeric', minute: '2-digit' });
  } catch {
    return target.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
}

function ratioToMinutes(ratio: number, min: number, max: number, step: number): number {
  const raw = min + ratio * (max - min);
  const snapped = Math.round(raw / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

function minutesToRatio(minutes: number, min: number, max: number): number {
  return Math.max(0, Math.min(1, (minutes - min) / (max - min)));
}

/** Interactive rotary studio dial with major/minor index ticks */
function RadialTimerDial({
  progress,
  accent,
  innerBg,
  eyebrowText,
  timeText,
  subText,
  isRunning,
  isDragging,
  minMinutes,
  maxMinutes,
  stepMinutes = STEP_MIN,
  onToggle,
  onDragStart,
  onDragChange,
  onDragEnd,
}: {
  progress: number;
  accent: string;
  innerBg: string;
  eyebrowText: string | null;
  timeText: string;
  subText: string;
  isRunning: boolean;
  isDragging: boolean;
  minMinutes: number;
  maxMinutes: number;
  stepMinutes?: number;
  onToggle: () => void;
  onDragStart: (minutes: number) => void;
  onDragChange: (minutes: number) => void;
  onDragEnd: (minutes: number) => void;
}) {
  const size = 256;
  const radius = 110;
  const center = size / 2;

  const dialRef = useRef<View>(null);
  const centerWinRef = useRef<{ cx: number; cy: number; ready: boolean }>({
    cx: 0,
    cy: 0,
    ready: false,
  });
  const latestMinutesRef = useRef(minMinutes);
  const hasMeasuredRef = useRef(false);

  const boundsRef = useRef({ minMinutes, maxMinutes, stepMinutes });
  boundsRef.current = { minMinutes, maxMinutes, stepMinutes };

  const callbacksRef = useRef({ onDragStart, onDragChange, onDragEnd });
  callbacksRef.current = { onDragStart, onDragChange, onDragEnd };

  const computeMinutesFromPoint = (pageX: number, pageY: number): number => {
    const { cx, cy } = centerWinRef.current;
    const dx = pageX - cx;
    const dy = pageY - cy;

    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg > 135) deg = 135;
    if (deg < -135) deg = -135;

    const ratio = (deg + 135) / 270;
    const { minMinutes: min, maxMinutes: max, stepMinutes: step } = boundsRef.current;
    return ratioToMinutes(ratio, min, max, step);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_evt, gs) => Math.hypot(gs.dx, gs.dy) > 6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        hasMeasuredRef.current = false;
        const pageX = evt.nativeEvent.pageX;
        const pageY = evt.nativeEvent.pageY;

        dialRef.current?.measureInWindow((x, y, w, h) => {
          if (w > 0 && h > 0) {
            centerWinRef.current = { cx: x + w / 2, cy: y + h / 2, ready: true };
            hasMeasuredRef.current = true;
            const mins = computeMinutesFromPoint(pageX, pageY);
            latestMinutesRef.current = mins;
            haptics.tick();
            callbacksRef.current.onDragStart(mins);
          }
        });
      },
      onPanResponderMove: (evt, gs) => {
        if (!centerWinRef.current.ready) return;
        const pageX = gs.moveX || evt.nativeEvent.pageX;
        const pageY = gs.moveY || evt.nativeEvent.pageY;
        const mins = computeMinutesFromPoint(pageX, pageY);
        if (mins !== latestMinutesRef.current) {
          latestMinutesRef.current = mins;
          haptics.tick();
          callbacksRef.current.onDragChange(mins);
        }
      },
      onPanResponderRelease: () => {
        if (!hasMeasuredRef.current) return;
        haptics.light();
        callbacksRef.current.onDragEnd(latestMinutesRef.current);
      },
      onPanResponderTerminate: () => {
        if (!hasMeasuredRef.current) return;
        callbacksRef.current.onDragEnd(latestMinutesRef.current);
      },
    })
  ).current;

  const clampedProgress = Math.max(0, Math.min(1, progress));

  const ticks = useMemo(() => {
    const arr = [];
    for (let i = 0; i < DIAL_TICKS; i++) {
      const ratio = i / (DIAL_TICKS - 1);
      const deg = -135 + ratio * 270;
      const rad = ((deg - 90) * Math.PI) / 180;
      const major = i % 5 === 0;
      const x = center + radius * Math.cos(rad);
      const y = center + radius * Math.sin(rad);
      arr.push({ idx: i, ratio, deg, x, y, major });
    }
    return arr;
  }, [center, radius]);

  const knobDeg = -135 + clampedProgress * 270;
  const knobRad = ((knobDeg - 90) * Math.PI) / 180;
  const knobX = center + radius * Math.cos(knobRad);
  const knobY = center + radius * Math.sin(knobRad);
  const showKnob = isDragging || clampedProgress > 0.01;

  return (
    <View
      ref={dialRef}
      {...panResponder.panHandlers}
      accessibilityRole="adjustable"
      style={[
        styles.dialWrap,
        { width: size, height: size },
        Platform.OS === 'web' &&
          ({ cursor: isDragging ? 'grabbing' : 'grab', userSelect: 'none' } as object),
      ]}
    >
      {ticks.map((tk) => {
        const lit = tk.ratio <= clampedProgress && clampedProgress > 0;
        const tickH = tk.major ? 14 : 8;
        const tickW = tk.major ? 2.6 : 1.8;
        return (
          <View
            key={tk.idx}
            pointerEvents="none"
            style={[
              styles.dialTick,
              {
                width: tickW,
                height: tickH,
                left: tk.x - tickW / 2,
                top: tk.y - tickH / 2,
                backgroundColor: lit
                  ? accent
                  : tk.major
                    ? 'rgba(255,255,255,0.22)'
                    : 'rgba(255,255,255,0.09)',
                transform: [{ rotate: `${tk.deg}deg` }],
              },
            ]}
          />
        );
      })}

      {showKnob && (
        <View
          pointerEvents="none"
          style={[
            styles.dialKnobOuter,
            {
              left: knobX - 12,
              top: knobY - 12,
              backgroundColor: `${accent}36`,
              transform: [{ scale: isDragging ? 1.25 : 1 }],
            },
          ]}
        >
          <View
            style={[styles.dialKnobCore, { backgroundColor: '#ffffff', borderColor: accent }]}
          />
        </View>
      )}

      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [
          styles.dialInnerOrb,
          {
            backgroundColor: innerBg,
            borderColor: isDragging
              ? accent
              : isRunning
                ? `${accent}55`
                : 'rgba(255,255,255,0.09)',
          },
          pressed && !isDragging && { transform: [{ scale: 0.97 }] },
        ]}
      >
        <View style={styles.dialInnerHalo} pointerEvents="none" />

        {eyebrowText && (
          <View style={styles.dialEyebrowRow}>
            {isRunning && !isDragging && (
              <View style={[styles.livePulseDot, { backgroundColor: accent }]} />
            )}
            <AppText
              variant="eyebrow"
              weight="extraBold"
              color={isDragging || isRunning ? accent : '#71717a'}
              style={styles.dialModeCap}
            >
              {eyebrowText}
            </AppText>
          </View>
        )}

        <AppText variant="display" weight="bold" color="#ffffff" style={styles.dialClock}>
          {timeText}
        </AppText>

        <AppText variant="caption" weight="semiBold" color="#a1a1aa" style={styles.microText}>
          {subText}
        </AppText>
      </Pressable>
    </View>
  );
}

export function FocusScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const isWide = width >= 660;
  const { t, bcp47 } = useT();

  const {
    isPlaying,
    mix,
    activeTracks,
    allTracks,
    allPresets,
    activePreset,
    dominantAccent,
    theme,
    prefs,
    togglePlay,
    setTrackVolume,
    applyMix,
    updatePrefs,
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
    sleepSecondsLeft,
    sleepProgress,
    startSleepTimer,
    cancelSleepTimer,
  } = useMixer();

  const [mode, setMode] = useState<'pomodoro' | 'sleep'>('pomodoro');
  const [isDraggingDial, setIsDraggingDial] = useState(false);
  const [draftMinutes, setDraftMinutes] = useState<number | null>(null);
  const [preferredSleepMin, setPreferredSleepMin] = useState<number>(30);

  const isSupporter = Boolean(prefs.supporterTier);
  const asmrTracks = useMemo(
    () => allTracks.filter((tr) => tr.category === 'asmr' && !tr.isCustom),
    [allTracks]
  );
  const activeAsmrCount = useMemo(
    () => (isSupporter ? asmrTracks.filter((tr) => (mix[tr.id] ?? 0) > 0.01).length : 0),
    [asmrTracks, isSupporter, mix]
  );

  const stageAccent =
    mode === 'pomodoro' && pomoPhase === 'break' ? '#34d399' : dominantAccent;

  const isTimerActive =
    mode === 'pomodoro' ? pomoRunning : sleepSecondsLeft !== null;

  // Signature top-right pulsing orb (paused when tab is unfocused)
  const auraAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isFocused) return;
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(auraAnim, {
          toValue: 1,
          duration: isPlaying || isTimerActive ? 3000 : 4200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(auraAnim, {
          toValue: 0,
          duration: isPlaying || isTimerActive ? 3000 : 4200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isFocused, isPlaying, isTimerActive, auraAnim]);

  const suggestedScenes = useMemo(() => {
    const targetCats =
      mode === 'pomodoro' ? ['focus', 'lofi'] : ['sleep', 'nature'];
    return allPresets.filter((p) => targetCats.includes(p.category)).slice(0, 5);
  }, [allPresets, mode]);

  const applyPomoMinutes = (mins: number) => {
    const clamped = Math.max(POMO_MIN, Math.min(POMO_MAX, mins));
    const builtIn = POMO_PRESETS.find((p) => p.workMin === clamped);
    if (builtIn) {
      selectPomoPreset(builtIn);
      return;
    }
    const breakMin = Math.max(1, Math.round(clamped / 5));
    const custom: PomoPreset = {
      id: `custom-${clamped}`,
      label: `${clamped} / ${breakMin}`,
      workMin: clamped,
      breakMin,
    };
    selectPomoPreset(custom);
  };

  const applySleepMinutes = (mins: number) => {
    const clamped = Math.max(SLEEP_MIN, Math.min(SLEEP_MAX, mins));
    setPreferredSleepMin(clamped);
    startSleepTimer(clamped);
  };

  const handleDialStart = (mins: number) => {
    setIsDraggingDial(true);
    setDraftMinutes(mins);
  };

  const handleDialChange = (mins: number) => {
    setDraftMinutes(mins);
  };

  const handleDialEnd = (mins: number) => {
    setIsDraggingDial(false);
    setDraftMinutes(null);
    if (mode === 'pomodoro') {
      applyPomoMinutes(mins);
    } else {
      applySleepMinutes(mins);
    }
  };

  const nudgeSleep = (delta: number) => {
    haptics.tick();
    const currentMins =
      sleepSecondsLeft !== null ? Math.ceil(sleepSecondsLeft / 60) : preferredSleepMin;
    const clamped = Math.max(SLEEP_MIN, Math.min(SLEEP_MAX, currentMins + delta));
    setPreferredSleepMin(clamped);
    if (sleepSecondsLeft !== null) {
      startSleepTimer(clamped);
    }
  };

  const switchMode = (next: 'pomodoro' | 'sleep') => {
    if (next === mode) return;
    haptics.tick();
    setIsDraggingDial(false);
    setDraftMinutes(null);
    setMode(next);
  };

  const activeDraft = isDraggingDial && draftMinutes !== null ? draftMinutes : null;

  const dialProgress =
    activeDraft !== null
      ? mode === 'pomodoro'
        ? minutesToRatio(activeDraft, POMO_MIN, POMO_MAX)
        : minutesToRatio(activeDraft, SLEEP_MIN, SLEEP_MAX)
      : mode === 'pomodoro'
        ? pomoProgress
        : sleepProgress;

  const dialEyebrow =
    activeDraft !== null
      ? t('focus.adjust')
      : isTimerActive
        ? mode === 'pomodoro'
          ? pomoPhase === 'work'
            ? t('focus.focusing')
            : t('focus.onBreak')
          : t('focus.sleeping')
        : t('focus.ready');

  const dialTimeText =
    activeDraft !== null
      ? formatTime(activeDraft * 60)
      : mode === 'pomodoro'
        ? formatTime(pomoSecondsLeft)
        : sleepSecondsLeft !== null
          ? formatTime(sleepSecondsLeft)
          : formatTime(preferredSleepMin * 60);

  const dialSubText =
    activeDraft !== null
      ? mode === 'pomodoro'
        ? t('focus.focusBreakSub', {
            work: activeDraft,
            brk: Math.max(1, Math.round(activeDraft / 5)),
          })
        : t('focus.stopsAt', { time: formatEndClock(activeDraft, bcp47) })
      : mode === 'pomodoro'
        ? pomoRunning
          ? t('focus.endsAt', {
              time: formatEndClock(Math.ceil(pomoSecondsLeft / 60), bcp47),
            })
          : t('focus.focusBreakSub', {
              work: pomoPreset.workMin,
              brk: pomoPreset.breakMin,
            })
        : sleepSecondsLeft !== null
          ? t('focus.stopsAt', {
              time: formatEndClock(Math.ceil(sleepSecondsLeft / 60), bcp47),
            })
          : t('focus.stopsAt', { time: formatEndClock(preferredSleepMin, bcp47) });

  const cycleFilledCount =
    completedSessions % 4 === 0 && completedSessions > 0 ? 4 : completedSessions % 4;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      {/* Single Pulsing Top-Right Ambient Orb */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.topRightOrb,
          {
            backgroundColor: stageAccent,
            opacity: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.22] }),
            transform: [
              { scale: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.14] }) },
            ],
          },
        ]}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isDraggingDial}
      >
        {/* Header Row: Title + Segmented Mode Capsule */}
        <View style={styles.topRow}>
          <View style={{ gap: 2 }}>
            <AppText variant="h1" color="#ffffff">
              {mode === 'pomodoro' ? t('tabs.focus') : t('focus.sleep')}
            </AppText>
          </View>

          <View style={[styles.modeSwitch, { backgroundColor: theme.card }]}>
            <Pressable
              onPress={() => switchMode('pomodoro')}
              style={[
                styles.modeBtn,
                mode === 'pomodoro' && { backgroundColor: `${stageAccent}24` },
              ]}
            >
              <Timer size={13} color={mode === 'pomodoro' ? stageAccent : '#71717a'} />
              <AppText
                variant="caption"
                weight="bold"
                color={mode === 'pomodoro' ? '#ffffff' : '#71717a'}
              >
                {t('focus.pomodoro')}
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => switchMode('sleep')}
              style={[
                styles.modeBtn,
                mode === 'sleep' && { backgroundColor: `${dominantAccent}24` },
              ]}
            >
              <Moon size={13} color={mode === 'sleep' ? dominantAccent : '#71717a'} />
              <AppText
                variant="caption"
                weight="bold"
                color={mode === 'sleep' ? '#ffffff' : '#71717a'}
              >
                {t('focus.sleep')}
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Hero Dial Stage */}
        <View
          style={[
            styles.stageCard,
            {
              backgroundColor: theme.card,
              borderColor:
                isDraggingDial || isTimerActive
                  ? `${stageAccent}44`
                  : 'rgba(255,255,255,0.08)',
            },
          ]}
        >
          {/* Stage Top Meta: Phase Pill + Cycle Dots / Fade Info */}
          <View style={styles.stageTopMeta}>
            <View style={[styles.phasePill, { backgroundColor: `${stageAccent}1A` }]}>
              {mode === 'pomodoro' ? (
                pomoPhase === 'work' ? (
                  <Timer size={11} color={stageAccent} />
                ) : (
                  <Coffee size={11} color={stageAccent} />
                )
              ) : (
                <Moon size={11} color={stageAccent} />
              )}
              <AppText
                variant="eyebrow"
                weight="extraBold"
                color={stageAccent}
                style={styles.phasePillText}
              >
                {mode === 'pomodoro'
                  ? pomoPhase === 'work'
                    ? t('focus.deepWork')
                    : t('focus.restBreak')
                  : t('focus.sleepTimer')}
              </AppText>
            </View>

            {mode === 'pomodoro' ? (
              <View style={styles.cycleCluster}>
                <View style={styles.cycleDots}>
                  {[0, 1, 2, 3].map((idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.cycleDot,
                        {
                          backgroundColor:
                            idx < cycleFilledCount ? stageAccent : 'rgba(255,255,255,0.14)',
                        },
                      ]}
                    />
                  ))}
                </View>
                <AppText variant="caption" weight="semiBold" color="#71717a" style={styles.microText}>
                  {t('focus.doneCount', { count: completedSessions })}
                </AppText>
              </View>
            ) : (
              <View style={styles.metaChip}>
                <AppText variant="caption" weight="semiBold" color="#a1a1aa" style={styles.microText}>
                  {t('focus.fadeOutSec', { sec: prefs.fadeOutSec })}
                </AppText>
              </View>
            )}
          </View>

          {/* Interactive Rotary Dial */}
          <RadialTimerDial
            progress={dialProgress}
            accent={stageAccent}
            innerBg={theme.bg}
            eyebrowText={dialEyebrow}
            timeText={dialTimeText}
            subText={dialSubText}
            isRunning={isTimerActive}
            isDragging={isDraggingDial}
            minMinutes={mode === 'pomodoro' ? POMO_MIN : SLEEP_MIN}
            maxMinutes={mode === 'pomodoro' ? POMO_MAX : SLEEP_MAX}
            onToggle={() => {
              haptics.light();
              if (mode === 'pomodoro') {
                togglePomo();
              } else if (sleepSecondsLeft !== null) {
                cancelSleepTimer();
              } else {
                applySleepMinutes(preferredSleepMin);
              }
            }}
            onDragStart={handleDialStart}
            onDragChange={handleDialChange}
            onDragEnd={handleDialEnd}
          />

          {/* Primary Transport Controls */}
          {mode === 'pomodoro' ? (
            <View style={styles.controlsRow}>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  resetPomo();
                }}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
              >
                <RotateCcw size={17} color="#e4e4e7" />
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.light();
                  togglePomo();
                }}
                style={({ pressed }) => [
                  styles.primaryStartBtn,
                  { backgroundColor: stageAccent },
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}
              >
                {pomoRunning ? (
                  <Pause size={17} color="#0D0D0F" fill="#0D0D0F" />
                ) : (
                  <Play size={17} color="#0D0D0F" fill="#0D0D0F" style={{ marginLeft: 2 }} />
                )}
                <AppText
                  variant="body"
                  weight="extraBold"
                  color="#0D0D0F"
                  style={styles.primaryStartText}
                >
                  {pomoRunning ? t('focus.pause') : t('focus.startFocus')}
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.tick();
                  skipPomoPhase();
                }}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
              >
                <SkipForward size={17} color="#e4e4e7" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.controlsRow}>
              <Pressable
                onPress={() => nudgeSleep(-5)}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
              >
                <Minus size={17} color="#e4e4e7" />
              </Pressable>

              {sleepSecondsLeft !== null ? (
                <Pressable
                  onPress={() => {
                    haptics.light();
                    cancelSleepTimer();
                  }}
                  style={({ pressed }) => [
                    styles.cancelSleepPill,
                    pressed && { transform: [{ scale: 0.96 }] },
                  ]}
                >
                  <AppText variant="body" weight="bold" color="#fda4af">
                    {t('focus.cancelTimer')}
                  </AppText>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    haptics.light();
                    applySleepMinutes(preferredSleepMin);
                  }}
                  style={({ pressed }) => [
                    styles.primaryStartBtn,
                    { backgroundColor: dominantAccent },
                    pressed && { transform: [{ scale: 0.96 }] },
                  ]}
                >
                  <Moon size={16} color="#0D0D0F" />
                  <AppText
                    variant="body"
                    weight="extraBold"
                    color="#0D0D0F"
                    style={styles.primaryStartText}
                  >
                    {t('focus.startSleepMin', { min: preferredSleepMin })}
                  </AppText>
                </Pressable>
              )}

              <Pressable
                onPress={() => nudgeSleep(5)}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
              >
                <Plus size={17} color="#e4e4e7" />
              </Pressable>
            </View>
          )}

          {!isTimerActive && !isDraggingDial && (
            <AppText variant="caption" color="#52525b" style={styles.hintText}>
              {t('focus.dialHint')}
            </AppText>
          )}
        </View>

        {/* Unified Timer Configuration Bento Card */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {mode === 'pomodoro' ? t('focus.sessionSetup') : t('focus.sleepSetup')}
          </AppText>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            {mode === 'pomodoro' ? (
              <>
                <View style={styles.fieldGroup}>
                  <AppText variant="body" weight="bold" color="#f4f4f5">
                    {t('focus.focusCadence')}
                  </AppText>
                  <View style={styles.segmentedRow}>
                    {POMO_PRESETS.map((p) => {
                      const selected = pomoPreset.id === p.id;
                      return (
                        <Pressable
                          key={p.id}
                          onPress={() => {
                            haptics.tick();
                            selectPomoPreset(p);
                          }}
                          style={({ pressed }) => [
                            styles.cadenceTile,
                            selected && {
                              backgroundColor: `${stageAccent}1E`,
                              borderColor: `${stageAccent}66`,
                            },
                            pressed && { transform: [{ scale: 0.97 }] },
                          ]}
                        >
                          <AppText
                            variant="numeric"
                            color={selected ? '#ffffff' : '#e4e4e7'}
                            style={{ fontSize: 15 }}
                          >
                            {p.workMin}/{p.breakMin}m
                          </AppText>
                          <AppText
                            variant="caption"
                            color={selected ? stageAccent : '#71717a'}
                            style={{ fontSize: 10 }}
                            numberOfLines={1}
                          >
                            {p.label.split(' ')[0]}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.fieldGroup}>
                  <AppText variant="body" weight="bold" color="#f4f4f5">
                    {t('focus.breakAudio')}
                  </AppText>
                  <View style={styles.segmentedRow}>
                    {BREAK_OPTIONS.map((opt) => {
                      const selected = prefs.breakBehavior === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => {
                            haptics.tick();
                            updatePrefs({ breakBehavior: opt.id });
                          }}
                          style={[
                            styles.segmentChip,
                            selected && {
                              backgroundColor: `${stageAccent}1E`,
                              borderColor: `${stageAccent}66`,
                            },
                          ]}
                        >
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={selected ? '#ffffff' : '#a1a1aa'}
                          >
                            {t(opt.labelKey)}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={styles.fieldGroup}>
                  <AppText variant="body" weight="bold" color="#f4f4f5">
                    {t('focus.quickDuration')}
                  </AppText>
                  <View style={[styles.durationGrid, isWide && styles.durationGridWide]}>
                    {SLEEP_DURATIONS.map((mins) => {
                      const selected = preferredSleepMin === mins;
                      return (
                        <Pressable
                          key={mins}
                          onPress={() => {
                            haptics.light();
                            applySleepMinutes(mins);
                          }}
                          style={({ pressed }) => [
                            styles.durationTile,
                            selected && {
                              backgroundColor: `${dominantAccent}1E`,
                              borderColor: `${dominantAccent}66`,
                            },
                            pressed && { transform: [{ scale: 0.96 }] },
                          ]}
                        >
                          <AppText
                            variant="numeric"
                            color={selected ? '#ffffff' : '#e4e4e7'}
                            style={styles.durationMin}
                          >
                            {mins}m
                          </AppText>
                          <AppText
                            variant="caption"
                            color={selected ? dominantAccent : '#71717a'}
                            style={{ fontSize: 10 }}
                          >
                            {formatEndClock(mins, bcp47)}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.fieldGroup}>
                  <AppText variant="body" weight="bold" color="#f4f4f5">
                    {t('focus.fadeOutDuration')}
                  </AppText>
                  <View style={styles.segmentedRow}>
                    {([5, 10, 30] as const).map((sec) => {
                      const selected = prefs.fadeOutSec === sec;
                      return (
                        <Pressable
                          key={sec}
                          onPress={() => {
                            haptics.tick();
                            updatePrefs({ fadeOutSec: sec });
                          }}
                          style={[
                            styles.segmentChip,
                            selected && {
                              backgroundColor: `${dominantAccent}1E`,
                              borderColor: `${dominantAccent}66`,
                            },
                          ]}
                        >
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={selected ? '#ffffff' : '#a1a1aa'}
                          >
                            {sec}s
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Unified Soundscape & Paired Scenes Card */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('focus.soundscape')}
          </AppText>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <View style={styles.soundHeaderRow}>
              <View style={[styles.iconBox, { backgroundColor: `${dominantAccent}1A` }]}>
                <Headphones size={16} color={dominantAccent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="body" weight="bold" color="#ffffff" numberOfLines={1}>
                  {activePreset
                    ? activePreset.name
                    : activeTracks.length > 0
                      ? activeTracks.length === 1
                        ? t('dock.layerOne')
                        : t('dock.layerMany', { count: activeTracks.length })
                      : t('focus.noSoundscape')}
                </AppText>
                <AppText variant="caption" color="#71717a" numberOfLines={1}>
                  {activePreset ? activePreset.tag : t('focus.pickSceneBelow')}
                </AppText>
              </View>

              <Pressable
                onPress={() => {
                  haptics.light();
                  togglePlay();
                }}
                style={({ pressed }) => [
                  styles.audioPillBtn,
                  isPlaying && {
                    backgroundColor: `${dominantAccent}22`,
                    borderColor: `${dominantAccent}66`,
                  },
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}
              >
                {isPlaying ? (
                  <Volume2 size={14} color={dominantAccent} />
                ) : (
                  <VolumeX size={14} color="#71717a" />
                )}
                <AppText
                  variant="caption"
                  weight="bold"
                  color={isPlaying ? dominantAccent : '#a1a1aa'}
                  style={styles.microText}
                >
                  {isPlaying ? t('focus.playing') : t('focus.paused')}
                </AppText>
              </Pressable>
            </View>

            <View style={styles.divider} />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sceneRail}
            >
              {suggestedScenes.map((preset) => {
                const selected = activePreset?.id === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => {
                      haptics.light();
                      applyMix(preset.mix);
                    }}
                    style={({ pressed }) => [
                      styles.scenePill,
                      {
                        backgroundColor: selected
                          ? `${stageAccent}1C`
                          : 'rgba(255,255,255,0.03)',
                        borderColor: selected
                          ? `${stageAccent}66`
                          : 'rgba(255,255,255,0.07)',
                      },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <Sparkles size={12} color={selected ? stageAccent : '#71717a'} />
                    <View>
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#e4e4e7'}
                      >
                        {preset.name}
                      </AppText>
                      <AppText variant="caption" color="#71717a" style={{ fontSize: 10 }}>
                        {preset.tag}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* ASMR Pack Quick Layers */}
        <View style={styles.sectionWrap}>
          <View style={styles.asmrSectionHead}>
            <View style={styles.asmrHeaderLeft}>
              {isSupporter ? (
                <Crown size={12} color="#FACC15" />
              ) : (
                <Lock size={12} color="#FACC15" />
              )}
              <AppText variant="eyebrow" color={isSupporter ? '#71717a' : '#FACC15'}>
                {t('focus.asmrQuickLayers')}
              </AppText>
            </View>

            {isSupporter ? (
              activeAsmrCount > 0 ? (
                <AppText
                  variant="caption"
                  weight="bold"
                  color={dominantAccent}
                  style={styles.microText}
                >
                  {t('focus.activeCount', { count: activeAsmrCount })}
                </AppText>
              ) : null
            ) : (
              <Pressable
                onPress={() => {
                  haptics.light();
                  navigation.navigate('Settings' as never);
                }}
                style={styles.asmrUnlockPill}
              >
                <AppText
                  variant="caption"
                  weight="extraBold"
                  color="#0D0D0F"
                  style={{ fontSize: 10 }}
                >
                  {t('mixer.unlock')}
                </AppText>
              </Pressable>
            )}
          </View>

          <View
            style={[
              styles.bentoCard,
              {
                backgroundColor: theme.card,
                borderColor: isSupporter ? 'rgba(255,255,255,0.07)' : 'rgba(250,204,21,0.22)',
              },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.asmrRail}
            >
              {asmrTracks.map((track) => {
                const locked = !isSupporter;
                const active = !locked && (mix[track.id] ?? 0) > 0.01;
                return (
                  <Pressable
                    key={track.id}
                    onPress={() => {
                      if (locked) {
                        haptics.tick();
                        navigation.navigate('Settings' as never);
                        return;
                      }
                      haptics.light();
                      setTrackVolume(track.id, active ? 0 : 0.55);
                    }}
                    style={({ pressed }) => [
                      styles.asmrTile,
                      {
                        backgroundColor: active
                          ? `${track.accent}1C`
                          : 'rgba(255,255,255,0.03)',
                        borderColor: active
                          ? `${track.accent}66`
                          : locked
                            ? 'rgba(250,204,21,0.16)'
                            : 'rgba(255,255,255,0.07)',
                        opacity: locked ? 0.72 : 1,
                      },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <View style={styles.asmrTileTop}>
                      {renderTrackIcon(track.id, active ? track.accent : '#a1a1aa', 15)}
                      {locked ? (
                        <Lock size={11} color="#FACC15" />
                      ) : (
                        <AppText
                          variant="eyebrow"
                          color={active ? track.accent : '#52525b'}
                          style={{ fontSize: 9 }}
                        >
                          {active ? t('focus.on') : t('mixer.off')}
                        </AppText>
                      )}
                    </View>
                    <AppText
                      variant="caption"
                      weight="bold"
                      color={active ? '#ffffff' : '#d4d4d8'}
                      numberOfLines={1}
                    >
                      {track.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  topRightOrb: {
    position: 'absolute',
    top: -120,
    right: -110,
    width: 380,
    height: 380,
    borderRadius: 190,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(110px)' } as object) : {}),
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 195,
    gap: 18,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  microText: {
    fontSize: 11,
  },
  modeSwitch: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 3,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
  },

  // Hero Stage Card & Studio Dial
  stageCard: {
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    gap: 14,
    alignItems: 'center',
  },
  stageTopMeta: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  phasePillText: {
    fontSize: 10,
    letterSpacing: 1,
  },
  cycleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cycleDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cycleDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  metaChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },

  dialWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  dialTick: {
    position: 'absolute',
    borderRadius: 2,
  },
  dialKnobOuter: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dialKnobCore: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 2,
  },
  dialInnerOrb: {
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    zIndex: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 10,
  },
  dialInnerHalo: {
    position: 'absolute',
    inset: 6,
    borderRadius: 82,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  dialEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dialModeCap: {
    fontSize: 9,
    letterSpacing: 1.4,
  },
  dialClock: {
    fontSize: 40,
    letterSpacing: -1.5,
  },

  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  circleStepBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 28,
    height: 46,
    borderRadius: 99,
  },
  primaryStartText: {
    fontSize: 14,
  },
  cancelSleepPill: {
    paddingHorizontal: 26,
    height: 46,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244,63,94,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
  },
  hintText: {
    fontSize: 11,
    marginTop: -2,
  },

  // Bento Sections (Matches SettingsScreen Rhythm)
  sectionWrap: {
    gap: 9,
  },
  sectionLabel: {
    paddingHorizontal: 4,
  },
  bentoCard: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 14,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  fieldGroup: {
    gap: 10,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cadenceTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 2,
  },
  segmentChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },

  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durationGridWide: {
    flexWrap: 'nowrap',
  },
  durationTile: {
    flexGrow: 1,
    minWidth: 86,
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 2,
  },
  durationMin: {
    fontSize: 15,
  },

  // Soundscape Card
  soundHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  sceneRail: {
    gap: 8,
    paddingRight: 4,
  },
  scenePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1,
  },

  // ASMR Quick Layers
  asmrSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  asmrHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  asmrUnlockPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: '#FACC15',
  },
  asmrRail: {
    gap: 8,
    paddingRight: 4,
  },
  asmrTile: {
    width: 126,
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    gap: 8,
  },
  asmrTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});