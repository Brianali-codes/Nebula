import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { NebulaLogo } from './NebulaLogo';
import { AppText } from './AppText';

interface AnimatedSplashProps {
  ready: boolean;
  bg: string;
  card: string;
  accent: string;
  onFinish: () => void;
}

const STAGE_SIZE = 250;
const GLOW_SIZE = 380;
const FLASH_SIZE = 90;
const RIPPLE_SIZE = 120;
const OUTER_RING_SIZE = 224;
const MID_RING_SIZE = 176;
const TILT_RING_SIZE = 204;
const LOGO_CORE_SIZE = 112;

const BRAND_LETTERS = ['N', 'E', 'B', 'U', 'L', 'A'];
const WAVE_BARS = [0.45, 0.9, 1.0, 0.72, 0.5];

const PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.1);
  const dist = i % 3 === 0 ? 148 : i % 2 === 0 ? 118 : 94;
  return {
    id: i,
    tx: Math.cos(angle) * dist,
    ty: Math.sin(angle) * dist,
    size: i % 3 === 0 ? 4.5 : i % 2 === 0 ? 3 : 2.2,
    useSecondary: i % 3 === 1,
    useWhite: i % 3 === 2,
  };
});

function centeredRect(size: number, container = STAGE_SIZE) {
  const offset = (container - size) / 2;
  return {
    position: 'absolute' as const,
    width: size,
    height: size,
    top: offset,
    left: offset,
  };
}

export function AnimatedSplash({
  ready,
  bg,
  card,
  accent,
  onFinish,
}: AnimatedSplashProps) {
  const { width, height } = useWindowDimensions();
  const useNative = Platform.OS !== 'web';
  const secondary = '#38bdf8';

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const warpScale = useRef(new Animated.Value(1)).current;

  const flashScale = useRef(new Animated.Value(0.1)).current;
  const flashOpacity = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const burstProgress = useRef(new Animated.Value(0)).current;

  const outerRingScale = useRef(new Animated.Value(0.35)).current;
  const midRingScale = useRef(new Animated.Value(0.35)).current;
  const tiltRingScale = useRef(new Animated.Value(0.2)).current;
  const ringsOpacity = useRef(new Animated.Value(0)).current;

  const orbitOuter = useRef(new Animated.Value(0)).current;
  const orbitMid = useRef(new Animated.Value(0)).current;
  const rippleOne = useRef(new Animated.Value(0)).current;
  const rippleTwo = useRef(new Animated.Value(0)).current;

  const logoScale = useRef(new Animated.Value(0.45)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const sheenProgress = useRef(new Animated.Value(0)).current;

  const letterAnims = useRef(BRAND_LETTERS.map(() => new Animated.Value(0))).current;
  const waveAnims = useRef(WAVE_BARS.map(() => new Animated.Value(0.25))).current;
  const taglineAnim = useRef(new Animated.Value(0)).current;

  const minTimePassedRef = useRef(false);
  const exitStartedRef = useRef(false);
  const readyRef = useRef(ready);
  readyRef.current = ready;

  const triggerExit = () => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;

    Animated.parallel([
      Animated.timing(warpScale, {
        toValue: 1.55,
        duration: 460,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 420,
        delay: 60,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start(() => {
      onFinish();
    });
  };

  useEffect(() => {
    const outerLoop = Animated.loop(
      Animated.timing(orbitOuter, {
        toValue: 1,
        duration: 14000,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const midLoop = Animated.loop(
      Animated.timing(orbitMid, {
        toValue: 1,
        duration: 9500,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const r1Loop = Animated.loop(
      Animated.timing(rippleOne, {
        toValue: 1,
        duration: 2400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      })
    );

    const r2Loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1200),
        Animated.timing(rippleTwo, {
          toValue: 1,
          duration: 2400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ])
    );

    const waveLoops = waveAnims.map((anim, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(idx * 90),
          Animated.timing(anim, {
            toValue: WAVE_BARS[idx],
            duration: 360,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: useNative,
          }),
          Animated.timing(anim, {
            toValue: 0.25,
            duration: 360,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: useNative,
          }),
        ])
      )
    );

    outerLoop.start();
    midLoop.start();
    r1Loop.start();
    r2Loop.start();
    waveLoops.forEach((l) => l.start());

    Animated.parallel([
      Animated.sequence([
        Animated.parallel([
          Animated.timing(flashOpacity, {
            toValue: 0.85,
            duration: 220,
            easing: Easing.out(Easing.quad),
            useNativeDriver: useNative,
          }),
          Animated.timing(flashScale, {
            toValue: 1.4,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
        ]),
        Animated.timing(flashOpacity, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),

      Animated.timing(glowAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),

      Animated.timing(burstProgress, {
        toValue: 1,
        duration: 1200,
        delay: 120,
        easing: Easing.out(Easing.exp),
        useNativeDriver: useNative,
      }),

      Animated.sequence([
        Animated.delay(140),
        Animated.parallel([
          Animated.timing(ringsOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: useNative,
          }),
          Animated.spring(outerRingScale, {
            toValue: 1,
            friction: 7,
            tension: 44,
            useNativeDriver: useNative,
          }),
          Animated.sequence([
            Animated.delay(90),
            Animated.spring(midRingScale, {
              toValue: 1,
              friction: 6.5,
              tension: 48,
              useNativeDriver: useNative,
            }),
          ]),
          Animated.sequence([
            Animated.delay(180),
            Animated.spring(tiltRingScale, {
              toValue: 1,
              friction: 6,
              tension: 46,
              useNativeDriver: useNative,
            }),
          ]),
        ]),
      ]),

      Animated.sequence([
        Animated.delay(160),
        Animated.parallel([
          Animated.timing(logoOpacity, {
            toValue: 1,
            duration: 360,
            useNativeDriver: useNative,
          }),
          Animated.spring(logoScale, {
            toValue: 1,
            friction: 6.5,
            tension: 54,
            useNativeDriver: useNative,
          }),
          Animated.timing(logoRotate, {
            toValue: 1,
            duration: 620,
            easing: Easing.out(Easing.back(1.4)),
            useNativeDriver: useNative,
          }),
        ]),
        Animated.timing(sheenProgress, {
          toValue: 1,
          duration: 640,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),

      Animated.sequence([
        Animated.delay(560),
        Animated.stagger(
          55,
          letterAnims.map((anim) =>
            Animated.spring(anim, {
              toValue: 1,
              friction: 7,
              tension: 64,
              useNativeDriver: useNative,
            })
          )
        ),
      ]),

      Animated.sequence([
        Animated.delay(960),
        Animated.timing(taglineAnim, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
    ]).start();

    const timer = setTimeout(() => {
      minTimePassedRef.current = true;
      if (readyRef.current) {
        triggerExit();
      }
    }, 2050);

    return () => {
      clearTimeout(timer);
      outerLoop.stop();
      midLoop.stop();
      r1Loop.stop();
      r2Loop.stop();
      waveLoops.forEach((l) => l.stop());
    };
  }, []);

  useEffect(() => {
    if (ready && minTimePassedRef.current) {
      triggerExit();
    }
  }, [ready]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          width,
          height,
          backgroundColor: bg,
          opacity: containerOpacity,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.warpWrap,
          {
            transform: [{ scale: warpScale }],
          },
        ]}
      >
        <View style={styles.stage}>
          {/* Feathered Dual-Tone SVG Nebula Glow (centered on logo) */}
          <Animated.View
            style={[
              centeredRect(GLOW_SIZE),
              {
                opacity: glowAnim,
                transform: [
                  {
                    scale: glowAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.55, 1.08],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width={GLOW_SIZE} height={GLOW_SIZE} viewBox="0 0 380 380">
              <Defs>
                <RadialGradient id="splashPrimaryGlow" cx="44%" cy="44%" r="48%">
                  <Stop offset="0%" stopColor={accent} stopOpacity="0.28" />
                  <Stop offset="55%" stopColor={accent} stopOpacity="0.08" />
                  <Stop offset="100%" stopColor={accent} stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="splashSecondaryGlow" cx="58%" cy="58%" r="46%">
                  <Stop offset="0%" stopColor={secondary} stopOpacity="0.22" />
                  <Stop offset="55%" stopColor={secondary} stopOpacity="0.06" />
                  <Stop offset="100%" stopColor={secondary} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect width="380" height="380" fill="url(#splashPrimaryGlow)" />
              <Rect width="380" height="380" fill="url(#splashSecondaryGlow)" />
            </Svg>
          </Animated.View>

          {/* 12 Radial Stardust Burst Particles */}
          {PARTICLES.map((p) => (
            <Animated.View
              key={p.id}
              style={{
                ...centeredRect(p.size),
                borderRadius: p.size / 2,
                backgroundColor: p.useWhite
                  ? '#ffffff'
                  : p.useSecondary
                  ? secondary
                  : accent,
                opacity: burstProgress.interpolate({
                  inputRange: [0, 0.18, 0.75, 1],
                  outputRange: [0, 0.9, 0.55, 0.28],
                }),
                transform: [
                  {
                    translateX: burstProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, p.tx],
                    }),
                  },
                  {
                    translateY: burstProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, p.ty],
                    }),
                  },
                  {
                    scale: burstProgress.interpolate({
                      inputRange: [0, 0.3, 1],
                      outputRange: [0.2, 1.4, 0.9],
                    }),
                  },
                ],
              }}
            />
          ))}

          {/* Singularity Ignition Flash */}
          <Animated.View
            style={[
              centeredRect(FLASH_SIZE),
              {
                borderRadius: FLASH_SIZE / 2,
                backgroundColor: accent,
                opacity: flashOpacity,
                transform: [{ scale: flashScale }],
              },
            ]}
          />

          {/* Dual Staggered Acoustic Ripples */}
          <Animated.View
            style={[
              centeredRect(RIPPLE_SIZE),
              styles.ripple,
              {
                borderRadius: RIPPLE_SIZE / 2,
                borderColor: accent,
                opacity: rippleOne.interpolate({
                  inputRange: [0, 0.22, 1],
                  outputRange: [0, 0.36, 0],
                }),
                transform: [
                  {
                    scale: rippleOne.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.78, 2.05],
                    }),
                  },
                ],
              },
            ]}
          />
          <Animated.View
            style={[
              centeredRect(RIPPLE_SIZE),
              styles.ripple,
              {
                borderRadius: RIPPLE_SIZE / 2,
                borderColor: secondary,
                opacity: rippleTwo.interpolate({
                  inputRange: [0, 0.22, 1],
                  outputRange: [0, 0.26, 0],
                }),
                transform: [
                  {
                    scale: rippleTwo.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.78, 2.05],
                    }),
                  },
                ],
              },
            ]}
          />

          {/* Outer Dashed Orbital Ring (Clockwise) */}
          <Animated.View
            style={[
              centeredRect(OUTER_RING_SIZE),
              styles.outerRing,
              {
                borderRadius: OUTER_RING_SIZE / 2,
                borderColor: `${accent}36`,
                opacity: ringsOpacity,
                transform: [
                  { scale: outerRingScale },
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
                styles.satelliteLg,
                {
                  top: -4,
                  left: OUTER_RING_SIZE / 2 - 4,
                  backgroundColor: accent,
                  shadowColor: accent,
                },
              ]}
            />
            <View
              style={[
                styles.satelliteSm,
                {
                  bottom: -2.5,
                  left: OUTER_RING_SIZE / 2 - 2.5,
                  backgroundColor: '#ffffff',
                },
              ]}
            />
          </Animated.View>

          {/* Mid Solid Orbital Ring (Counter-Clockwise) */}
          <Animated.View
            style={[
              centeredRect(MID_RING_SIZE),
              styles.midRing,
              {
                borderRadius: MID_RING_SIZE / 2,
                borderColor: `${secondary}38`,
                opacity: ringsOpacity,
                transform: [
                  { scale: midRingScale },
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
                styles.satelliteLg,
                {
                  right: -4,
                  top: MID_RING_SIZE / 2 - 4,
                  backgroundColor: secondary,
                  shadowColor: secondary,
                },
              ]}
            />
          </Animated.View>

          {/* 3D Tilted Elliptical Saturn Ring */}
          <Animated.View
            style={[
              centeredRect(TILT_RING_SIZE),
              styles.tiltRing,
              {
                borderRadius: TILT_RING_SIZE / 2,
                borderColor: `${accent}55`,
                opacity: ringsOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.7],
                }),
                transform: [
                  { rotate: '-24deg' },
                  { scaleX: tiltRingScale },
                  {
                    scaleY: tiltRingScale.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 0.36],
                    }),
                  },
                ],
              },
            ]}
          />

          {/* Recessed Logo Core with Spin-Settle & Glass Sheen */}
          <Animated.View
            style={[
              centeredRect(LOGO_CORE_SIZE),
              styles.logoCore,
              {
                backgroundColor: card,
                borderColor: `${accent}66`,
                opacity: logoOpacity,
                transform: [
                  { scale: logoScale },
                  {
                    rotate: logoRotate.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['-18deg', '0deg'],
                    }),
                  },
                ],
              },
            ]}
          >
            <NebulaLogo size={64} primary={accent} secondary={secondary} />

            <Animated.View
              pointerEvents="none"
              style={[
                styles.sheenBar,
                {
                  opacity: sheenProgress.interpolate({
                    inputRange: [0, 0.25, 0.75, 1],
                    outputRange: [0, 0.45, 0.45, 0],
                  }),
                  transform: [
                    { rotate: '28deg' },
                    {
                      translateX: sheenProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-110, 110],
                      }),
                    },
                  ],
                },
              ]}
            />
          </Animated.View>
        </View>

        {/* Kinetic Letter-by-Letter Wordmark */}
        <View style={styles.wordmarkSection}>
          <View style={styles.letterRow}>
            {BRAND_LETTERS.map((char, idx) => (
              <Animated.View
                key={`${char}-${idx}`}
                style={{
                  opacity: letterAnims[idx],
                  transform: [
                    {
                      translateY: letterAnims[idx].interpolate({
                        inputRange: [0, 1],
                        outputRange: [18, 0],
                      }),
                    },
                    {
                      scale: letterAnims[idx].interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.8, 1],
                      }),
                    },
                  ],
                }}
              >
                <AppText variant="h1" weight="extraBold" color="#ffffff" style={styles.brandLetter}>
                  {char}
                </AppText>
              </Animated.View>
            ))}
          </View>

          <Animated.View
            style={[
              styles.taglineWrap,
              {
                opacity: taglineAnim,
                transform: [
                  {
                    translateY: taglineAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [8, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.waveRow}>
              {waveAnims.map((anim, idx) => (
                <Animated.View
                  key={idx}
                  style={[
                    styles.waveBar,
                    {
                      backgroundColor: idx % 2 === 0 ? accent : secondary,
                      transform: [{ scaleY: anim }],
                    },
                  ]}
                />
              ))}
            </View>
            <AppText variant="eyebrow" color="#71717a" style={styles.tagline}>
              AMBIENT FOCUS STUDIO
            </AppText>
          </Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  warpWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  stage: {
    width: STAGE_SIZE,
    height: STAGE_SIZE,
    overflow: 'visible',
  },
  ripple: {
    borderWidth: 1.25,
  },
  outerRing: {
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  midRing: {
    borderWidth: 1,
  },
  tiltRing: {
    borderWidth: 1.5,
  },
  satelliteLg: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  satelliteSm: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  logoCore: {
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.55,
    shadowRadius: 24,
    elevation: 14,
  },
  sheenBar: {
    position: 'absolute',
    top: -34,
    left: (LOGO_CORE_SIZE - 34) / 2,
    width: 34,
    height: 180,
    backgroundColor: 'rgba(255,255,255,0.42)',
  },
  wordmarkSection: {
    alignItems: 'center',
    gap: 14,
  },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandLetter: {
    fontSize: 26,
    letterSpacing: 0,
  },
  taglineWrap: {
    alignItems: 'center',
    gap: 9,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 18,
  },
  waveBar: {
    width: 3,
    height: 16,
    borderRadius: 99,
  },
  tagline: {
    letterSpacing: 2.6,
    fontSize: 10,
  },
});