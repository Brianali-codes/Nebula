import React, { useEffect, useRef } from 'react';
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

export function EqualizerBars({ active, color }: { active: boolean; color: string }) {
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
}

export function TactileFader({
  value,
  accent,
  height = 34,
  onChange,
  accessibilityLabel,
}: {
  value: number;
  accent: string;
  height?: number;
  onChange: (val: number) => void;
  accessibilityLabel?: string;
}) {
  const trackRef = useRef<View>(null);
  const metricsRef = useRef({ x: 0, width: 0, ready: false });
  const lastSnapRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const updateFromPageX = (pageX: number) => {
    const { x, width, ready } = metricsRef.current;
    if (!ready || width <= 0) return;
    const raw = (pageX - x) / width;
    const clamped = Math.max(0, Math.min(1, raw));
    const next = clamped < 0.02 ? 0 : clamped > 0.98 ? 1 : Number(clamped.toFixed(2));
    if ((next === 0 || next === 1) && lastSnapRef.current !== next) {
      haptics.tick();
    }
    lastSnapRef.current = next;
    onChangeRef.current(next);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_evt, gs) =>
        Math.abs(gs.dx) > 4 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        metricsRef.current.ready = false;
        const pageX = evt.nativeEvent.pageX;
        trackRef.current?.measureInWindow((x, _y, width) => {
          if (width > 0) {
            metricsRef.current = { x, width, ready: true };
            updateFromPageX(pageX);
          }
        });
      },
      onPanResponderMove: (evt, gestureState) => {
        if (!metricsRef.current.ready) return;
        const pageX = gestureState.moveX || evt.nativeEvent.pageX;
        updateFromPageX(pageX);
      },
    })
  ).current;

  const pct = Math.max(0, Math.min(100, value * 100));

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
}

/** Tall rounded vertical capsule slider inspired by the Ambient Mode UI */
export function VerticalTactileFader({
  value,
  accent,
  height = 148,
  onChange,
  accessibilityLabel,
}: {
  value: number;
  accent: string;
  height?: number;
  onChange: (val: number) => void;
  accessibilityLabel?: string;
}) {
  const trackRef = useRef<View>(null);
  const metricsRef = useRef({ y: 0, height: 0, ready: false });
  const lastSnapRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const updateFromPageY = (pageY: number) => {
    const { y, height: h, ready } = metricsRef.current;
    if (!ready || h <= 0) return;
    const raw = 1 - (pageY - y) / h;
    const clamped = Math.max(0, Math.min(1, raw));
    const next = clamped < 0.02 ? 0 : clamped > 0.98 ? 1 : Number(clamped.toFixed(2));
    if ((next === 0 || next === 1) && lastSnapRef.current !== next) {
      haptics.tick();
    }
    lastSnapRef.current = next;
    onChangeRef.current(next);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_evt, gs) => Math.abs(gs.dy) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        metricsRef.current.ready = false;
        const pageY = evt.nativeEvent.pageY;
        trackRef.current?.measureInWindow((_x, y, _w, h) => {
          if (h > 0) {
            metricsRef.current = { y, height: h, ready: true };
            updateFromPageY(pageY);
          }
        });
      },
      onPanResponderMove: (evt, gestureState) => {
        if (!metricsRef.current.ready) return;
        const pageY = gestureState.moveY || evt.nativeEvent.pageY;
        updateFromPageY(pageY);
      },
    })
  ).current;

  const pct = Math.max(0, Math.min(100, value * 100));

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
      {/* Rising warm liquid fill */}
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

      {/* Crisp horizontal handle bar near the fill top */}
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

      {/* Centered percentage readout near bottom */}
      <Text
        pointerEvents="none"
        style={[styles.vPctText, pct > 18 && { color: '#ffffff' }]}
      >
        {Math.round(pct)}%
      </Text>
    </View>
  );
}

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