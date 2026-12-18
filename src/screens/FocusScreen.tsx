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
import { useNavigation } from '@react-navigation/native';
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
import { haptics } from '../utils/haptics';

const BREAK_OPTIONS: { id: BreakBehavior; label: string; hint: string }[] = [
  { id: 'duck', label: 'Duck 25%', hint: 'Softens mix' },
  { id: 'pause', label: 'Auto-Pause', hint: 'Silence break' },
  { id: 'keep', label: 'Keep Full', hint: 'Unchanged' },
];

const SLEEP_DURATIONS = [15, 30, 45, 60, 90];
const DIAL_TICKS = 36;

const POMO_MIN = 5;
const POMO_MAX = 90;
const SLEEP_MIN = 5;
const SLEEP_MAX = 120;
const STEP_MIN = 5;

function formatEndClock(minutesFromNow: number): string {
  const target = new Date(Date.now() + minutesFromNow * 60 * 1000);
  return target.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function ratioToMinutes(ratio: number, min: number, max: number, step: number): number {
  const raw = min + ratio * (max - min);
  const snapped = Math.round(raw / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

function minutesToRatio(minutes: number, min: number, max: number): number {
  return Math.max(0, Math.min(1, (minutes - min) / (max - min)));
}

/** Interactive rotary tick-arc thermostat dial */
function RadialTimerDial({
  progress,
  accent,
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
  eyebrowText: string;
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
  const size = 252;
  const radius = 108;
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
      const x = center + radius * Math.cos(rad);
      const y = center + radius * Math.sin(rad);
      arr.push({ idx: i, ratio, deg, x, y });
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
      accessibilityLabel="Rotary timer dial. Drag around the ring to adjust minutes."
      style={[
        styles.dialWrap,
        { width: size, height: size },
        Platform.OS === 'web' &&
          ({ cursor: isDragging ? 'grabbing' : 'grab', userSelect: 'none' } as object),
      ]}
    >
      {ticks.map((t) => {
        const lit = t.ratio <= clampedProgress && clampedProgress > 0;
        return (
          <View
            key={t.idx}
            pointerEvents="none"
            style={[
              styles.dialTick,
              {
                left: t.x - 1.5,
                top: t.y - 6,
                backgroundColor: lit ? accent : 'rgba(255,255,255,0.12)',
                transform: [{ rotate: `${t.deg}deg` }],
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
              left: knobX - 11,
              top: knobY - 11,
              backgroundColor: `${accent}38`,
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
            borderColor: isDragging
              ? accent
              : isRunning
              ? `${accent}55`
              : 'rgba(255,255,255,0.08)',
          },
          pressed && !isDragging && { transform: [{ scale: 0.97 }] },
        ]}
      >
        <AppText
          variant="eyebrow"
          weight="extraBold"
          color={isDragging ? accent : '#71717a'}
          style={styles.dialModeCap}
        >
          {eyebrowText}
        </AppText>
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
  const { width } = useWindowDimensions();
  const isWide = width >= 660;

  const {
    isPlaying,
    mix,
    activeTracks,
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

  // Rotary drag draft state
  const [isDraggingDial, setIsDraggingDial] = useState(false);
  const [draftMinutes, setDraftMinutes] = useState<number | null>(null);
  const [preferredSleepMin, setPreferredSleepMin] = useState<number>(30);

  const isSupporter = Boolean(prefs.supporterTier);
  const asmrTracks = useMemo(() => TRACKS.filter((t) => t.category === 'asmr'), []);

  const stageAccent =
    mode === 'pomodoro' && pomoPhase === 'break' ? '#34d399' : dominantAccent;

  const isTimerActive =
    mode === 'pomodoro' ? pomoRunning : sleepSecondsLeft !== null;

  const auraAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isPlaying && !isTimerActive && !isDraggingDial) {
      auraAnim.stopAnimation();
      Animated.timing(auraAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(auraAnim, {
          toValue: 1,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(auraAnim, {
          toValue: 0,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPlaying, isTimerActive, isDraggingDial, auraAnim]);

  const suggestedScenes = useMemo(() => {
    const targetCats =
      mode === 'pomodoro' ? ['focus', 'lofi'] : ['sleep', 'nature'];
    return allPresets.filter((p) => targetCats.includes(p.category)).slice(0, 4);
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
      label: `Custom ${clamped} / ${breakMin}`,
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
      ? 'SET DURATION'
      : isTimerActive
      ? 'ACTIVE'
      : 'DRAG RING';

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
        ? `${activeDraft}m focus · ${Math.max(1, Math.round(activeDraft / 5))}m break`
        : `Until ${formatEndClock(activeDraft)}`
      : mode === 'pomodoro'
      ? pomoPreset.label
      : sleepSecondsLeft !== null
      ? 'Shutting off'
      : 'Tap orb to start';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.topAura,
          {
            backgroundColor: stageAccent,
            opacity: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.09, 0.2] }),
            transform: [
              { scale: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
            ],
          },
        ]}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isDraggingDial}
      >
        {/* Top Row: Eyebrow + Capsule Switcher */}
        <View style={styles.topRow}>
          <AppText variant="eyebrow" color="#71717a" style={styles.eyebrow}>
            {mode === 'pomodoro' ? 'FOCUS DIAL' : 'SLEEP DIAL'}
          </AppText>

          <View style={[styles.modeSwitch, { backgroundColor: theme.card }]}>
            <Pressable
              onPress={() => {
                setIsDraggingDial(false);
                setDraftMinutes(null);
                setMode('pomodoro');
              }}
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
                Pomodoro
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => {
                setIsDraggingDial(false);
                setDraftMinutes(null);
                setMode('sleep');
              }}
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
                Sleep
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Radial Dial Stage Card */}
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
          <View style={styles.stageTopMeta}>
            <View style={[styles.phasePill, { backgroundColor: `${stageAccent}1E` }]}>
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
                    ? 'DEEP FOCUS'
                    : 'SHORT BREAK'
                  : 'SLEEP FADE'}
              </AppText>
            </View>

            <AppText variant="caption" weight="semiBold" color="#71717a">
              {mode === 'pomodoro'
                ? `${completedSessions} cycles`
                : `${prefs.fadeOutSec}s fade-out`}
            </AppText>
          </View>

          <RadialTimerDial
            progress={dialProgress}
            accent={stageAccent}
            eyebrowText={dialEyebrow}
            timeText={dialTimeText}
            subText={dialSubText}
            isRunning={isTimerActive}
            isDragging={isDraggingDial}
            minMinutes={mode === 'pomodoro' ? POMO_MIN : SLEEP_MIN}
            maxMinutes={mode === 'pomodoro' ? POMO_MAX : SLEEP_MAX}
            onToggle={() => {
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

          {mode === 'pomodoro' ? (
            <View style={styles.controlsRow}>
              <Pressable
                onPress={resetPomo}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
                accessibilityLabel="Reset Pomodoro"
              >
                <RotateCcw size={17} color="#e4e4e7" />
              </Pressable>

              <Pressable
                onPress={togglePomo}
                style={({ pressed }) => [
                  styles.primaryStartBtn,
                  { backgroundColor: stageAccent },
                  pressed && { transform: [{ scale: 0.95 }] },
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
                  {pomoRunning ? 'Pause' : 'Start'}
                </AppText>
              </Pressable>

              <Pressable
                onPress={skipPomoPhase}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
                accessibilityLabel="Skip phase"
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
                accessibilityLabel="Decrease sleep timer by 5 minutes"
              >
                <Minus size={17} color="#e4e4e7" />
              </Pressable>

              {sleepSecondsLeft !== null ? (
                <Pressable onPress={cancelSleepTimer} style={styles.cancelSleepPill}>
                  <AppText variant="body" weight="bold" color="#fda4af">
                    Cancel Timer
                  </AppText>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => applySleepMinutes(preferredSleepMin)}
                  style={({ pressed }) => [
                    styles.primaryStartBtn,
                    { backgroundColor: dominantAccent },
                    pressed && { transform: [{ scale: 0.95 }] },
                  ]}
                >
                  <Moon size={16} color="#0D0D0F" />
                  <AppText
                    variant="body"
                    weight="extraBold"
                    color="#0D0D0F"
                    style={styles.primaryStartText}
                  >
                    Start {preferredSleepMin}m
                  </AppText>
                </Pressable>
              )}

              <Pressable
                onPress={() => nudgeSleep(5)}
                style={({ pressed }) => [
                  styles.circleStepBtn,
                  pressed && { transform: [{ scale: 0.93 }] },
                ]}
                accessibilityLabel="Increase sleep timer by 5 minutes"
              >
                <Plus size={17} color="#e4e4e7" />
              </Pressable>
            </View>
          )}

          {/* Linked Soundscape Strip */}
          <View style={styles.linkedAudioStrip}>
            <View style={styles.linkedLeft}>
              <Headphones size={14} color={dominantAccent} />
              <AppText
                variant="caption"
                weight="semiBold"
                color="#e4e4e7"
                style={styles.linkedLabel}
                numberOfLines={1}
              >
                {activePreset
                  ? activePreset.name
                  : activeTracks.length > 0
                  ? `${activeTracks.length} layers active`
                  : 'No layers active'}
              </AppText>
            </View>

            <Pressable
              onPress={togglePlay}
              style={[
                styles.audioPillBtn,
                isPlaying && {
                  backgroundColor: `${dominantAccent}22`,
                  borderColor: `${dominantAccent}55`,
                },
              ]}
            >
              {isPlaying ? (
                <Volume2 size={13} color={dominantAccent} />
              ) : (
                <VolumeX size={13} color="#71717a" />
              )}
              <AppText
                variant="caption"
                weight="bold"
                color={isPlaying ? dominantAccent : '#71717a'}
                style={styles.microText}
              >
                {isPlaying ? 'Playing' : 'Muted'}
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Bento Configuration Cards */}
        {mode === 'pomodoro' ? (
          <View style={[styles.bentoRow, isWide && styles.bentoRowWide]}>
            <View
              style={[
                styles.bentoCard,
                isWide && styles.bentoHalf,
                { backgroundColor: theme.card },
              ]}
            >
              <AppText variant="eyebrow" color="#71717a">
                INTERVAL CADENCE
              </AppText>
              <View style={styles.stackOptions}>
                {POMO_PRESETS.map((p) => {
                  const selected = pomoPreset.id === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => selectPomoPreset(p)}
                      style={[
                        styles.optionTile,
                        selected && {
                          backgroundColor: `${stageAccent}1A`,
                          borderColor: `${stageAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="body"
                        weight="bold"
                        color={selected ? '#ffffff' : '#e4e4e7'}
                      >
                        {p.label}
                      </AppText>
                      <AppText
                        variant="caption"
                        weight="semiBold"
                        color="#71717a"
                        style={styles.microText}
                      >
                        {p.workMin}m · {p.breakMin}m
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View
              style={[
                styles.bentoCard,
                isWide && styles.bentoHalf,
                { backgroundColor: theme.card },
              ]}
            >
              <AppText variant="eyebrow" color="#71717a">
                BREAK AUDIO
              </AppText>
              <View style={styles.stackOptions}>
                {BREAK_OPTIONS.map((opt) => {
                  const selected = prefs.breakBehavior === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => updatePrefs({ breakBehavior: opt.id })}
                      style={[
                        styles.optionTile,
                        selected && {
                          backgroundColor: `${stageAccent}1A`,
                          borderColor: `${stageAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="body"
                        weight="bold"
                        color={selected ? '#ffffff' : '#e4e4e7'}
                      >
                        {opt.label}
                      </AppText>
                      <AppText
                        variant="caption"
                        weight="semiBold"
                        color="#71717a"
                        style={styles.microText}
                      >
                        {opt.hint}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.sleepModules}>
            <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
              <AppText variant="eyebrow" color="#71717a">
                QUICK PRESETS
              </AppText>
              <View style={styles.durationGrid}>
                {SLEEP_DURATIONS.map((mins) => (
                  <Pressable
                    key={mins}
                    onPress={() => applySleepMinutes(mins)}
                    style={({ pressed }) => [
                      styles.durationTile,
                      pressed && {
                        borderColor: `${dominantAccent}66`,
                        backgroundColor: `${dominantAccent}18`,
                      },
                    ]}
                  >
                    <AppText
                      variant="numeric"
                      weight="extraBold"
                      color="#ffffff"
                      style={styles.durationMin}
                    >
                      {mins}m
                    </AppText>
                    <AppText
                      variant="caption"
                      weight="semiBold"
                      color="#71717a"
                      style={styles.microText}
                    >
                      {formatEndClock(mins)}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
              <AppText variant="eyebrow" color="#71717a">
                FADE-OUT CURVE
              </AppText>
              <View style={styles.fadeRow}>
                {([5, 10, 30] as const).map((sec) => {
                  const selected = prefs.fadeOutSec === sec;
                  return (
                    <Pressable
                      key={sec}
                      onPress={() => updatePrefs({ fadeOutSec: sec })}
                      style={[
                        styles.fadeTile,
                        selected && {
                          backgroundColor: `${dominantAccent}1A`,
                          borderColor: `${dominantAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="body"
                        weight="bold"
                        color={selected ? '#ffffff' : '#e4e4e7'}
                      >
                        {sec}s
                      </AppText>
                      <AppText
                        variant="caption"
                        weight="semiBold"
                        color="#71717a"
                        style={styles.microText}
                      >
                        {sec === 5 ? 'Quick' : sec === 10 ? 'Gentle' : 'Gradual'}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* ASMR Pack Quick Layers (Horizontal Rail — locked until Supporter Pack unlocked) */}
        <View
          style={[
            styles.bentoCard,
            {
              backgroundColor: theme.card,
              borderColor: isSupporter ? 'rgba(255,255,255,0.07)' : 'rgba(250,204,21,0.22)',
            },
          ]}
        >
          <View style={styles.asmrHeader}>
            <View style={styles.asmrHeaderLeft}>
              {isSupporter ? (
                <Crown size={13} color="#FACC15" />
              ) : (
                <Lock size={13} color="#FACC15" />
              )}
              <AppText variant="eyebrow" color={isSupporter ? '#71717a' : '#FACC15'}>
                ASMR PACK ({asmrTracks.length})
              </AppText>
            </View>

            {!isSupporter && (
              <Pressable
                onPress={() => {
                  haptics.light();
                  navigation.navigate('Settings' as never);
                }}
                style={styles.asmrUnlockPill}
              >
                <AppText variant="caption" weight="extraBold" color="#0D0D0F" style={{ fontSize: 10 }}>
                  Unlock in Settings
                </AppText>
              </Pressable>
            )}
          </View>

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
                        : 'rgba(255,255,255,0.04)',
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
                    {renderTrackIcon(track.id, active ? track.accent : '#a1a1aa', 16)}
                    {locked ? (
                      <Lock size={12} color="#FACC15" />
                    ) : (
                      <AppText
                        variant="eyebrow"
                        color={active ? track.accent : '#52525b'}
                        style={{ fontSize: 9 }}
                      >
                        {active ? 'ON' : 'OFF'}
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

        {/* Recommended Scenes Rail */}
        <View style={styles.pairingSection}>
          <AppText variant="eyebrow" color="#71717a">
            {mode === 'pomodoro' ? 'PAIR WITH FOCUS SCENES' : 'PAIR WITH SLEEP SCENES'}
          </AppText>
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
                  onPress={() => applyMix(preset.mix)}
                  style={[
                    styles.scenePill,
                    {
                      backgroundColor: selected ? `${stageAccent}1A` : theme.card,
                      borderColor: selected ? `${stageAccent}66` : 'rgba(255,255,255,0.07)',
                    },
                  ]}
                >
                  <Sparkles size={12} color={selected ? stageAccent : '#71717a'} />
                  <View>
                    <AppText
                      variant="body"
                      weight="bold"
                      color={selected ? '#ffffff' : '#e4e4e7'}
                    >
                      {preset.name}
                    </AppText>
                    <AppText
                      variant="caption"
                      weight="medium"
                      color="#71717a"
                      style={styles.microText}
                    >
                      {preset.tag}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  topAura: {
    position: 'absolute',
    top: -150,
    alignSelf: 'center',
    width: 420,
    height: 420,
    borderRadius: 210,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(110px)' } as object) : {}),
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    letterSpacing: 1.5,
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },

  // Stage Card & Radial Dial
  stageCard: {
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    gap: 16,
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

  dialWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  dialTick: {
    position: 'absolute',
    width: 3,
    height: 12,
    borderRadius: 2,
  },
  dialKnobOuter: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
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
    width: 174,
    height: 174,
    borderRadius: 87,
    backgroundColor: '#1E1E22',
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
    backgroundColor: 'rgba(255,255,255,0.06)',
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
    paddingHorizontal: 26,
    height: 46,
    borderRadius: 99,
  },
  primaryStartText: {
    fontSize: 14,
  },
  cancelSleepPill: {
    paddingHorizontal: 24,
    height: 46,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244,63,94,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
  },

  linkedAudioStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  linkedLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  linkedLabel: { flex: 1 },
  audioPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },

  // Bento Cards
  bentoRow: { gap: 12 },
  bentoRowWide: { flexDirection: 'row' },
  bentoCard: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 12,
  },
  bentoHalf: { flex: 1 },
  stackOptions: { gap: 8 },
  optionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },

  sleepModules: { gap: 12 },
  durationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationTile: {
    flexGrow: 1,
    minWidth: 96,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 3,
  },
  durationMin: {
    fontSize: 17,
  },
  fadeRow: { flexDirection: 'row', gap: 8 },
  fadeTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 2,
  },

  // ASMR Pack Bento Card
  asmrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
    width: 132,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    gap: 8,
  },
  asmrTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  pairingSection: { gap: 10 },
  sceneRail: { gap: 8, paddingRight: 6 },
  scenePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
});