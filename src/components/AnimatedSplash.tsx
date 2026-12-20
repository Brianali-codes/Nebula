import React, { useEffect, useId, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

interface AnimatedSplashProps {
  ready: boolean;
  bg: string;
  card?: string;
  accent: string;
  onFinish: () => void;
}

const LOGO_SIZE = 132;

export function AnimatedSplash({
  ready,
  bg,
  accent,
  onFinish,
}: AnimatedSplashProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const useNative = Platform.OS !== 'web';
  const secondary = '#38bdf8';

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const stageOpacity = useRef(new Animated.Value(0)).current;
  const stageScale = useRef(new Animated.Value(0.86)).current;
  const corePulse = useRef(new Animated.Value(0)).current;

  // 3 independent gyroscopic axes for NebulaLogo's 3 rings
  const ringHaloAnim = useRef(new Animated.Value(0)).current;
  const ringMainAnim = useRef(new Animated.Value(0)).current;
  const ringInnerAnim = useRef(new Animated.Value(0)).current;

  const minTimePassedRef = useRef(false);
  const exitStartedRef = useRef(false);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const triggerExit = () => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;

    Animated.parallel([
      Animated.timing(stageScale, {
        toValue: 1.15,
        duration: 360,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 340,
        delay: 30,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start(() => {
      onFinishRef.current();
    });
  };

  useEffect(() => {
    const haloLoop = Animated.loop(
      Animated.timing(ringHaloAnim, {
        toValue: 1,
        duration: 4600,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const mainLoop = Animated.loop(
      Animated.timing(ringMainAnim, {
        toValue: 1,
        duration: 3600,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const innerLoop = Animated.loop(
      Animated.timing(ringInnerAnim, {
        toValue: 1,
        duration: 2800,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(corePulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(corePulse, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    haloLoop.start();
    mainLoop.start();
    innerLoop.start();
    pulseLoop.start();

    Animated.parallel([
      Animated.timing(stageOpacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.spring(stageScale, {
        toValue: 1,
        friction: 7,
        tension: 56,
        useNativeDriver: useNative,
      }),
    ]).start();

    const timer = setTimeout(() => {
      minTimePassedRef.current = true;
      if (readyRef.current) {
        triggerExit();
      }
    }, 1550);

    return () => {
      clearTimeout(timer);
      haloLoop.stop();
      mainLoop.stop();
      innerLoop.stop();
      pulseLoop.stop();
    };
  }, []);

  useEffect(() => {
    if (ready && minTimePassedRef.current) {
      triggerExit();
    }
  }, [ready]);

  const haloGrad = `splashHalo_${uid}`;
  const waveGrad = `splashWave_${uid}`;
  const starGrad = `splashStar_${uid}`;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          backgroundColor: bg,
          opacity: containerOpacity,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.logoStage,
          {
            opacity: stageOpacity,
            transform: [{ scale: stageScale }],
          },
        ]}
      >
        {/* Ring 1: Outer acoustic halo (3D Dyson axis A) */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { perspective: 600 },
                { rotateY: '52deg' },
                {
                  rotateX: ringHaloAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
                {
                  rotateZ: ringHaloAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={LOGO_SIZE} height={LOGO_SIZE} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id={haloGrad} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={accent} />
                <Stop offset="1" stopColor={secondary} />
              </LinearGradient>
            </Defs>
            <Circle
              cx="32"
              cy="32"
              r="26"
              stroke={`url(#${haloGrad})`}
              strokeWidth="2.5"
              strokeOpacity="0.45"
            />
          </Svg>
        </Animated.View>

        {/* Ring 2: Tilted orbital soundwave (3D Dyson axis B) */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { perspective: 600 },
                { rotateX: '48deg' },
                {
                  rotateY: ringMainAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['360deg', '0deg'],
                  }),
                },
                {
                  rotateZ: ringMainAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={LOGO_SIZE} height={LOGO_SIZE} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id={waveGrad} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={accent} />
                <Stop offset="1" stopColor={secondary} />
              </LinearGradient>
            </Defs>
            <Path
              d="M11 38C15 24 31 15 47 19C53 20.5 55 25 53 30C49 41 33 49 17 45"
              stroke={`url(#${waveGrad})`}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Ring 3: Secondary inner wave (3D Dyson axis C) */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { perspective: 600 },
                { rotateY: '-44deg' },
                {
                  rotateX: ringInnerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['360deg', '0deg'],
                  }),
                },
                {
                  rotateZ: ringInnerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['360deg', '0deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={LOGO_SIZE} height={LOGO_SIZE} viewBox="0 0 64 64" fill="none">
            <Path
              d="M21 26C26 20 38 19 44 25"
              stroke={secondary}
              strokeWidth="2.2"
              strokeOpacity="0.72"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Center: 4-point Nebula core star */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                {
                  scale: corePulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.94, 1.07],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={LOGO_SIZE} height={LOGO_SIZE} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id={starGrad} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={accent} />
                <Stop offset="1" stopColor={secondary} />
              </LinearGradient>
            </Defs>
            <Path
              d="M32 21L34.6 29.4L43 32L34.6 34.6L32 43L29.4 34.6L21 32L29.4 29.4L32 21Z"
              fill={`url(#${starGrad})`}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 999,
    elevation: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoStage: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});