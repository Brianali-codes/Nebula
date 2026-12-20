import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { haptics } from '../utils/haptics';

const COMMIT_THROTTLE_MS = 50;

export const EqualizerBars = React.memo(function EqualizerBars({
  active,
  color,
}: {
  active: boolean;
  color: string;
}) {
  const bars = useRef([
    new Animated.Value(0.25),
    new Animated.Value(0.6),
    new Animated.Value(0.35),
  ]).current;

  useEffect(() => {
    if (!active) {
      bars.forEach((b) => {
        b.stopAnimation();
        Animated.timing(b, {
          toValue: 0.22,
          duration: 220,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      });
      return;
    }

    const durations = [460, 340, 560];
    const loops = bars.map((bar, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(bar, {
            toValue: 1,
            duration: durations[idx],
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(bar, {
            toValue: 0.22,
            duration: durations[idx],
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: Platform.OS !== 'web',
          }),
        ])
      )
    );

    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [active, bars]);

  return (
    <View style={styles.eqWrap}>
      {bars.map((bar, i) => (
        <Animated.View
          key={i}
          style={[
            styles.eqBar,
            {
              backgroundColor: active ? color : 'rgba(255,255,255,0.16)',
              transform: [{ scaleY: bar }],
            },
          ]}
        />
      ))}
    </View>
  );
});

export const TactileFader = React.memo(function TactileFader({
  value,
  accent,
  height = 34,
  onChange,
  onDragStateChange,
  accessibilityLabel,
}: {
  value: number;
  accent: string;
  height?: number;
  onChange: (val: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
  accessibilityLabel?: string;
}) {
  const [draftVal, setDraftVal] = useState<number | null>(null);
  const displayVal = draftVal ?? value;

  const trackRef = useRef<View>(null);
  const metricsRef = useRef({ x: 0, width: 0, ready: false });
  const latestValRef = useRef(displayVal);
  const lastCommitTsRef = useRef(0);
  const lastHapticStepRef = useRef(Math.round(displayVal * 20));
  const rafRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onDragStateChangeRef = useRef(onDragStateChange);
  onDragStateChangeRef.current = onDragStateChange;

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      onDragStateChangeRef.current?.(false);
    };
  }, []);

  const applyValue = (next: number, immediate = false) => {
    if (next === latestValRef.current && !immediate) return;
    latestValRef.current = next;

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        setDraftVal(latestValRef.current);
      });
    }

    const step = Math.round(next * 20);
    if (step !== lastHapticStepRef.current) {
      lastHapticStepRef.current = step;
      if (step === 0 || step === 20) haptics.light();
      else haptics.tick();
    }

    const now = Date.now();
    if (immediate || now - lastCommitTsRef.current >= COMMIT_THROTTLE_MS) {
      lastCommitTsRef.current = now;
      onChangeRef.current(next);
    }
  };

  const updateFromPageX = (pageX: number, immediate = false) => {
    const { x, width, ready } = metricsRef.current;
    if (!ready || width <= 0) return;
    const raw = (pageX - x) / width;
    const clamped = Math.max(0, Math.min(1, raw));
    const next = clamped < 0.02 ? 0 : clamped > 0.98 ? 1 : Math.round(clamped * 100) / 100;
    applyValue(next, immediate);
  };

  const finishDrag = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setDraftVal(null);
    onDragStateChangeRef.current?.(false);
    onChangeRef.current(latestValRef.current);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: (_evt, gs) =>
        Math.abs(gs.dx) > 3 && Math.abs(gs.dx) >= Math.abs(gs.dy),
      onMoveShouldSetPanResponderCapture: (_evt, gs) =>
        Math.abs(gs.dx) > 3 && Math.abs(gs.dx) >= Math.abs(gs.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const { pageX, locationX } = evt.nativeEvent;
        lastCommitTsRef.current = 0;
        onDragStateChangeRef.current?.(true);

        if (metricsRef.current.width > 0 && typeof locationX === 'number') {
          metricsRef.current = {
            x: pageX - locationX,
            width: metricsRef.current.width,
            ready: true,
          };
          updateFromPageX(pageX, true);
        } else {
          trackRef.current?.measureInWindow((x, _y, width) => {
            if (width > 0) {
              metricsRef.current = { x, width, ready: true };
              updateFromPageX(pageX, true);
            }
          });
        }
      },
      onPanResponderMove: (evt, gs) => {
        if (!metricsRef.current.ready) return;
        const pageX = gs.moveX || evt.nativeEvent.pageX;
        updateFromPageX(pageX);
      },
      onPanResponderRelease: finishDrag,
      onPanResponderTerminate: finishDrag,
    })
  ).current;

  const pct = Math.max(0, Math.min(100, displayVal * 100));

  return (
    <View
      ref={trackRef}
      {...panResponder.panHandlers}
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => {
        metricsRef.current.width = e.nativeEvent.layout.width;
      }}
      style={[
        styles.faderTrack,
        { height },
        Platform.OS === 'web' && ({ cursor: 'ew-resize', userSelect: 'none' } as object),
      ]}
    >
      <View pointerEvents="none" style={styles.faderTicks}>
        {[0.25, 0.5, 0.75].map((pos) => (
          <View key={pos} style={styles.faderTickDot} />
        ))}
      </View>

      <View
        pointerEvents="none"
        style={[
          styles.faderFill,
          {
            width: `${pct}%`,
            backgroundColor: `${accent}3A`,
            borderRightWidth: pct > 1 ? 2 : 0,
            borderRightColor: accent,
          },
        ]}
      />

      {pct > 4 && (
        <View
          pointerEvents="none"
          style={[
            styles.faderThumb,
            { left: `${pct}%`, backgroundColor: '#ffffff' },
          ]}
        />
      )}
    </View>
  );
});

/** Tall rounded vertical capsule slider inspired by the Ambient Mode UI */
export const VerticalTactileFader = React.memo(function VerticalTactileFader({
  value,
  accent,
  height = 148,
  onChange,
  onDragStateChange,
  accessibilityLabel,
}: {
  value: number;
  accent: string;
  height?: number;
  onChange: (val: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
  accessibilityLabel?: string;
}) {
  const [draftVal, setDraftVal] = useState<number | null>(null);
  const displayVal = draftVal ?? value;

  const trackRef = useRef<View>(null);
  const metricsRef = useRef({ y: 0, height: 0, ready: false });
  const latestValRef = useRef(displayVal);
  const lastCommitTsRef = useRef(0);
  const lastHapticStepRef = useRef(Math.round(displayVal * 20));
  const rafRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onDragStateChangeRef = useRef(onDragStateChange);
  onDragStateChangeRef.current = onDragStateChange;

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      onDragStateChangeRef.current?.(false);
    };
  }, []);

  const applyValue = (next: number, immediate = false) => {
    if (next === latestValRef.current && !immediate) return;
    latestValRef.current = next;

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        setDraftVal(latestValRef.current);
      });
    }

    const step = Math.round(next * 20);
    if (step !== lastHapticStepRef.current) {
      lastHapticStepRef.current = step;
      if (step === 0 || step === 20) haptics.light();
      else haptics.tick();
    }

    const now = Date.now();
    if (immediate || now - lastCommitTsRef.current >= COMMIT_THROTTLE_MS) {
      lastCommitTsRef.current = now;
      onChangeRef.current(next);
    }
  };

  const updateFromPageY = (pageY: number, immediate = false) => {
    const { y, height: h, ready } = metricsRef.current;
    if (!ready || h <= 0) return;
    const raw = 1 - (pageY - y) / h;
    const clamped = Math.max(0, Math.min(1, raw));
    const next = clamped < 0.02 ? 0 : clamped > 0.98 ? 1 : Math.round(clamped * 100) / 100;
    applyValue(next, immediate);
  };

  const finishDrag = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setDraftVal(null);
    onDragStateChangeRef.current?.(false);
    onChangeRef.current(latestValRef.current);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: (_evt, gs) => Math.abs(gs.dy) > 3,
      onMoveShouldSetPanResponderCapture: (_evt, gs) => Math.abs(gs.dy) > 3,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const { pageY, locationY } = evt.nativeEvent;
        lastCommitTsRef.current = 0;
        onDragStateChangeRef.current?.(true);

        if (metricsRef.current.height > 0 && typeof locationY === 'number') {
          metricsRef.current = {
            y: pageY - locationY,
            height: metricsRef.current.height,
            ready: true,
          };
          updateFromPageY(pageY, true);
        } else {
          trackRef.current?.measureInWindow((_x, y, _w, h) => {
            if (h > 0) {
              metricsRef.current = { y, height: h, ready: true };
              updateFromPageY(pageY, true);
            }
          });
        }
      },
      onPanResponderMove: (evt, gs) => {
        if (!metricsRef.current.ready) return;
        const pageY = gs.moveY || evt.nativeEvent.pageY;
        updateFromPageY(pageY);
      },
      onPanResponderRelease: finishDrag,
      onPanResponderTerminate: finishDrag,
    })
  ).current;

  const pct = Math.max(0, Math.min(100, displayVal * 100));

  return (
    <View
      ref={trackRef}
      {...panResponder.panHandlers}
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => {
        metricsRef.current.height = e.nativeEvent.layout.height;
      }}
      style={[
        styles.vTrack,
        {
          height,
          borderColor: pct > 1 ? `${accent}44` : 'rgba(255,255,255,0.07)',
        },
        Platform.OS === 'web' && ({ cursor: 'ns-resize', userSelect: 'none' } as object),
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          styles.vFill,
          {
            height: `${pct}%`,
            backgroundColor: `${accent}36`,
            borderTopWidth: pct > 2 ? 2 : 0,
            borderTopColor: accent,
          },
        ]}
      />

      {pct > 8 && (
        <View
          pointerEvents="none"
          style={[
            styles.vHandle,
            {
              bottom: `${pct}%`,
              backgroundColor: '#ffffff',
            },
          ]}
        />
      )}

      <Text
        pointerEvents="none"
        style={[styles.vPctText, pct > 18 && { color: '#ffffff' }]}
      >
        {Math.round(pct)}%
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  eqWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 14,
  },
  eqBar: {
    width: 3,
    height: 14,
    borderRadius: 2,
  },
  faderTrack: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  faderTicks: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
  },
  faderTickDot: {
    width: 2,
    height: 5,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  faderFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  faderThumb: {
    position: 'absolute',
    width: 3,
    height: '48%',
    borderRadius: 2,
    marginLeft: -6,
  },
  vTrack: {
    width: '100%',
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14,
  },
  vFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  vHandle: {
    position: 'absolute',
    width: 22,
    height: 3.5,
    borderRadius: 2,
    marginBottom: -9,
    opacity: 0.9,
  },
  vPctText: {
    color: '#64748b',
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});