import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import {
  getAodFontStyle,
  type AodConfig,
} from '../constants/mixerData';
import { AppText } from './AppText';

export interface AodClockFaceProps {
  aod: AodConfig;
  hh: string;
  mm: string;
  ss: string;
  meridiem: string;
  showingTimer: boolean;
  timerFormatted: string;
  timerProgress: number;
  primaryAccent: string;
  clockColor: string;
  isPlaying: boolean;
  isWide: boolean;
}

const USE_NATIVE = Platform.OS !== 'web';

/** 5x7 LED Dot-Matrix bitmaps for Nothing-OS / LED AOD style */
const DOT_MATRIX_FONT: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['01110', '10001', '00001', '00110', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ':': ['000', '010', '010', '000', '010', '010', '000'],
};

const WAVE_HEIGHTS = [0.28, 0.55, 0.85, 0.45, 0.95, 0.65, 1.0, 0.62, 0.9, 0.42, 0.8, 0.5, 0.3];

const ASTRAL_STARS = [
  { x: -116, y: -74, size: 3, delay: 0 },
  { x: 112, y: -68, size: 2.5, delay: 700 },
  { x: -124, y: 58, size: 2.5, delay: 1400 },
  { x: 118, y: 72, size: 3.5, delay: 400 },
  { x: -34, y: -128, size: 2, delay: 1100 },
  { x: 46, y: 124, size: 2.5, delay: 1800 },
];

/** Single mechanical 3D split-flap tile that flips whenever its character changes */
function FlipDigitTile({
  char,
  color,
  fontStyle,
  compact = false,
}: {
  char: string;
  color: string;
  fontStyle: object;
  compact?: boolean;
}) {
  const [shown, setShown] = useState(char);
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (char === shown) return;

    Animated.timing(flipAnim, {
      toValue: 1,
      duration: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start(() => {
      setShown(char);
      flipAnim.setValue(-1);
      Animated.spring(flipAnim, {
        toValue: 0,
        friction: 7,
        tension: 90,
        useNativeDriver: USE_NATIVE,
      }).start();
    });
  }, [char, shown, flipAnim]);

  const rotateX = flipAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['82deg', '0deg', '-82deg'],
  });

  return (
    <Animated.View
      style={[
        styles.flipTile,
        compact && styles.flipTileCompact,
        {
          transform: [{ perspective: 420 }, { rotateX }],
        },
      ]}
    >
      <View style={styles.flipTopHalf} />
      <View style={styles.flipBottomHalf} />
      <View style={styles.flipHinge} />
      <View style={[styles.flipPin, { left: 4 }]} />
      <View style={[styles.flipPin, { right: 4 }]} />
      <AppText
        variant="display"
        color={color}
        style={[
          styles.flipDigit,
          compact && styles.flipDigitCompact,
          fontStyle,
        ]}
      >
        {shown}
      </AppText>
    </Animated.View>
  );
}

/** 5x7 LED Dot-Matrix digit grid with scanline shimmer */
function DotMatrixClock({
  text,
  accent,
  clockColor,
  compact,
}: {
  text: string;
  accent: string;
  clockColor: string;
  compact: boolean;
}) {
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(scanAnim, {
        toValue: 1,
        duration: 3400,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: USE_NATIVE,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [scanAnim]);

  const dotSize = compact ? 5.5 : 8;
  const dotGap = compact ? 2.5 : 3.5;

  return (
    <View style={styles.matrixWrap}>
      <View style={[styles.matrixRow, { gap: compact ? 8 : 12 }]}>
        {text.split('').map((ch, charIdx) => {
          const glyph = DOT_MATRIX_FONT[ch] ?? DOT_MATRIX_FONT['0'];
          const isColon = ch === ':';
          return (
            <View key={`${charIdx}-${ch}`} style={{ gap: dotGap }}>
              {glyph.map((rowStr, rIdx) => (
                <View key={rIdx} style={{ flexDirection: 'row', gap: dotGap }}>
                  {rowStr.split('').map((bit, cIdx) => {
                    const lit = bit === '1';
                    return (
                      <View
                        key={cIdx}
                        style={{
                          width: dotSize,
                          height: dotSize,
                          borderRadius: dotSize / 2,
                          backgroundColor: lit
                            ? isColon
                              ? accent
                              : clockColor
                            : 'rgba(255,255,255,0.045)',
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          );
        })}
      </View>

      {/* Subtle animated scanline */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.matrixScanline,
          {
            backgroundColor: accent,
            transform: [
              {
                translateY: scanAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-44, 44],
                }),
              },
            ],
            opacity: scanAnim.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0.06, 0.28, 0.06],
            }),
          },
        ]}
      />
    </View>
  );
}

/** Hybrid Analog 60-Tick Watch Bezel + Digital Readout */
function EclipseHaloClock({
  heroTime,
  secondsNum,
  showingTimer,
  timerProgress,
  primaryAccent,
  clockColor,
  fontStyle,
  showSeconds,
  isWide,
}: {
  heroTime: string;
  secondsNum: number;
  showingTimer: boolean;
  timerProgress: number;
  primaryAccent: string;
  clockColor: string;
  fontStyle: object;
  showSeconds: boolean;
  isWide: boolean;
}) {
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const size = isWide ? 310 : 264;
  const center = size / 2;
  const radius = size / 2 - 14;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const ticks = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const deg = i * 6;
      const rad = ((deg - 90) * Math.PI) / 180;
      const x = center + radius * Math.cos(rad);
      const y = center + radius * Math.sin(rad);
      return { i, deg, x, y, major: i % 5 === 0 };
    });
  }, [center, radius]);

  const activeTick = showingTimer
    ? Math.round(timerProgress * 59)
    : secondsNum;
  const handDeg = showingTimer ? timerProgress * 360 : secondsNum * 6;

  return (
    <View style={[styles.haloStage, { width: size, height: size }]}>
      {/* Breathing outer eclipse ring */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloOuterGlow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: primaryAccent,
            opacity: pulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.18, 0.45],
            }),
            transform: [
              {
                scale: pulseAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.985, 1.02],
                }),
              },
            ],
          },
        ]}
      />

      {/* 60 radial watch ticks */}
      {ticks.map((t) => {
        const isLit = showingTimer ? t.i <= activeTick : t.i === activeTick;
        const h = t.major ? 10 : 5;
        return (
          <View
            key={t.i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: t.x - 1,
              top: t.y - h / 2,
              width: t.major ? 2.2 : 1.5,
              height: h,
              borderRadius: 2,
              backgroundColor: isLit
                ? primaryAccent
                : t.major
                ? 'rgba(255,255,255,0.28)'
                : 'rgba(255,255,255,0.1)',
              transform: [{ rotate: `${t.deg}deg` }],
            }}
          />
        );
      })}

      {/* Live sweeping orb marker */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ rotate: `${handDeg}deg` }] },
        ]}
      >
        <View
          style={[
            styles.haloSweepOrb,
            {
              left: center - 4,
              top: 6,
              backgroundColor: primaryAccent,
              shadowColor: primaryAccent,
            },
          ]}
        />
      </View>

      <AppText
        variant="display"
        color={clockColor}
        style={[
          styles.heroClock,
          { fontSize: showSeconds && !showingTimer ? 48 : isWide ? 74 : 62 },
          fontStyle,
        ]}
      >
        {heroTime}
      </AppText>
    </View>
  );
}

/** 13-Bar Acoustic Wave Horizon Divider */
function AcousticHorizonWave({
  accent,
  isPlaying,
}: {
  accent: string;
  isPlaying: boolean;
}) {
  const barAnims = useRef(WAVE_HEIGHTS.map(() => new Animated.Value(0.2))).current;

  useEffect(() => {
    if (!isPlaying) {
      barAnims.forEach((a) =>
        Animated.timing(a, {
          toValue: 0.2,
          duration: 350,
          useNativeDriver: USE_NATIVE,
        }).start()
      );
      return;
    }

    const loops = barAnims.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 75),
          Animated.timing(anim, {
            toValue: WAVE_HEIGHTS[i],
            duration: 520 + (i % 3) * 140,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(anim, {
            toValue: 0.2,
            duration: 520 + (i % 3) * 140,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
        ])
      )
    );

    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [isPlaying, barAnims]);

  return (
    <View style={styles.waveRow}>
      {barAnims.map((anim, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.waveBar,
            {
              backgroundColor: accent,
              transform: [{ scaleY: anim }],
            },
          ]}
        />
      ))}
    </View>
  );
}

export function AodClockFace({
  aod,
  hh,
  mm,
  ss,
  meridiem,
  showingTimer,
  timerFormatted,
  timerProgress,
  primaryAccent,
  clockColor,
  isPlaying,
  isWide,
}: AodClockFaceProps) {
  const colonAnim = useRef(new Animated.Value(1)).current;
  const orbitOuter = useRef(new Animated.Value(0)).current;
  const orbitInner = useRef(new Animated.Value(0)).current;
  const neonBreath = useRef(new Animated.Value(0)).current;

  // Breathing colon & cursor pulse
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(colonAnim, {
          toValue: 0.25,
          duration: 850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(colonAnim, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [colonAnim]);

  // Dual celestial orbits for 'astral_dot'
  useEffect(() => {
    if (aod.styleId !== 'astral_dot') return;
    orbitOuter.setValue(0);
    orbitInner.setValue(0);

    const l1 = Animated.loop(
      Animated.timing(orbitOuter, {
        toValue: 1,
        duration: 32000,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE,
      })
    );
    const l2 = Animated.loop(
      Animated.timing(orbitInner, {
        toValue: 1,
        duration: 21000,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE,
      })
    );
    l1.start();
    l2.start();
    return () => {
      l1.stop();
      l2.stop();
    };
  }, [aod.styleId, orbitOuter, orbitInner]);

  // Neon breathing pulse for 'neon_pulse'
  useEffect(() => {
    if (aod.styleId !== 'neon_pulse') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(neonBreath, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(neonBreath, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [aod.styleId, neonBreath]);

  const fontStyle = getAodFontStyle(aod.fontId);
  const heroTime = showingTimer
    ? timerFormatted
    : aod.showSeconds
    ? `${hh}:${mm}:${ss}`
    : `${hh}:${mm}`;

  const [splitA, splitB] = showingTimer ? timerFormatted.split(':') : [hh, mm];
  const secondsNum = Number(ss) || 0;

  // 1. PRO: Retro Mechanical Split-Flap Tiles
  if (aod.styleId === 'flip_desk') {
    const showSecTiles = !showingTimer && aod.showSeconds;
    return (
      <View style={styles.flipContainer}>
        <View style={styles.flipGroup}>
          <FlipDigitTile char={splitA[0] ?? '0'} color={clockColor} fontStyle={fontStyle} compact={showSecTiles} />
          <FlipDigitTile char={splitA[1] ?? '0'} color={clockColor} fontStyle={fontStyle} compact={showSecTiles} />
        </View>

        <Animated.View style={{ opacity: colonAnim }}>
          <AppText variant="display" color={primaryAccent} style={styles.flipColon}>
            :
          </AppText>
        </Animated.View>

        <View style={styles.flipGroup}>
          <FlipDigitTile char={splitB[0] ?? '0'} color={clockColor} fontStyle={fontStyle} compact={showSecTiles} />
          <FlipDigitTile char={splitB[1] ?? '0'} color={clockColor} fontStyle={fontStyle} compact={showSecTiles} />
        </View>

        {showSecTiles && (
          <>
            <Animated.View style={{ opacity: colonAnim }}>
              <AppText variant="h2" color="#52525b">
                :
              </AppText>
            </Animated.View>
            <View style={styles.flipGroup}>
              <FlipDigitTile char={ss[0] ?? '0'} color={primaryAccent} fontStyle={fontStyle} compact />
              <FlipDigitTile char={ss[1] ?? '0'} color={primaryAccent} fontStyle={fontStyle} compact />
            </View>
          </>
        )}
      </View>
    );
  }

  // 2. PRO: Nothing-OS / LED Dot-Matrix Grid
  if (aod.styleId === 'cyber_matrix') {
    return (
      <DotMatrixClock
        text={heroTime}
        accent={primaryAccent}
        clockColor={clockColor}
        compact={aod.showSeconds && !showingTimer}
      />
    );
  }

  // 3. PRO: Eclipse Halo Analog + Digital Watch Face
  if (aod.styleId === 'halo_ring') {
    return (
      <EclipseHaloClock
        heroTime={heroTime}
        secondsNum={secondsNum}
        showingTimer={showingTimer}
        timerProgress={timerProgress}
        primaryAccent={primaryAccent}
        clockColor={clockColor}
        fontStyle={fontStyle}
        showSeconds={aod.showSeconds}
        isWide={isWide}
      />
    );
  }

  // 4. PRO: Astral Dual-Orbit Celestial AOD
  if (aod.styleId === 'astral_dot') {
    const outerSize = isWide ? 316 : 268;
    const innerSize = isWide ? 246 : 208;
    return (
      <View style={[styles.haloStage, { width: outerSize, height: outerSize }]}>
        {ASTRAL_STARS.map((st, idx) => (
          <Animated.View
            key={idx}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: st.size,
              height: st.size,
              borderRadius: st.size / 2,
              backgroundColor: idx % 2 === 0 ? primaryAccent : '#ffffff',
              opacity: colonAnim.interpolate({
                inputRange: [0.25, 1],
                outputRange: idx % 2 === 0 ? [0.15, 0.65] : [0.55, 0.15],
              }),
              transform: [{ translateX: st.x }, { translateY: st.y }],
            }}
          />
        ))}

        {/* Outer dashed clockwise orbit */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbitCircle,
            {
              width: outerSize,
              height: outerSize,
              borderRadius: outerSize / 2,
              borderColor: `${primaryAccent}33`,
              borderStyle: 'dashed',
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
              styles.satOrb,
              { left: outerSize / 2 - 4, top: -4, backgroundColor: primaryAccent },
            ]}
          />
        </Animated.View>

        {/* Inner counter-clockwise orbit */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbitCircle,
            {
              width: innerSize,
              height: innerSize,
              borderRadius: innerSize / 2,
              borderColor: 'rgba(255,255,255,0.12)',
              transform: [
                {
                  rotate: orbitInner.interpolate({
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
              styles.satSmall,
              { right: -2.5, top: innerSize / 2 - 2.5, backgroundColor: '#ffffff' },
            ]}
          />
        </Animated.View>

        <AppText
          variant="display"
          color={clockColor}
          style={[
            styles.heroClock,
            { fontSize: aod.showSeconds && !showingTimer ? 48 : isWide ? 74 : 62 },
            fontStyle,
          ]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  // 5. PRO: Neon Glow Breathing Frame
  if (aod.styleId === 'neon_pulse') {
    return (
      <Animated.View
        style={[
          styles.neonFrame,
          {
            borderColor: primaryAccent,
            shadowColor: primaryAccent,
            transform: [
              {
                scale: neonBreath.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.985, 1.018],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.inlineRow}>
          <AppText
            variant="display"
            color={primaryAccent}
            style={[
              styles.heroClock,
              isWide && styles.heroClockWide,
              aod.showSeconds && !showingTimer && { fontSize: 54 },
              fontStyle,
              {
                textShadowColor: primaryAccent,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 24,
              },
            ]}
          >
            {splitA}
          </AppText>
          <Animated.View style={{ opacity: colonAnim }}>
            <AppText
              variant="display"
              color={primaryAccent}
              style={[
                styles.heroClock,
                isWide && styles.heroClockWide,
                aod.showSeconds && !showingTimer && { fontSize: 54 },
                { marginHorizontal: 2 },
              ]}
            >
              :
            </AppText>
          </Animated.View>
          <AppText
            variant="display"
            color={primaryAccent}
            style={[
              styles.heroClock,
              isWide && styles.heroClockWide,
              aod.showSeconds && !showingTimer && { fontSize: 54 },
              fontStyle,
              {
                textShadowColor: primaryAccent,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 24,
              },
            ]}
          >
            {splitB}
          </AppText>
          {!showingTimer && aod.showSeconds && (
            <AppText
              variant="h2"
              color="#a1a1aa"
              style={[fontStyle, { marginLeft: 6, marginBottom: 10 }]}
            >
              {ss}
            </AppText>
          )}
        </View>
      </Animated.View>
    );
  }

  // 6. PRO: Horizon Wave Split
  if (aod.styleId === 'horizon_split') {
    return (
      <View style={styles.horizonWrap}>
        <View style={styles.inlineRow}>
          <AppText
            variant="display"
            color={clockColor}
            style={[
              styles.heroClock,
              isWide && styles.heroClockWide,
              aod.showSeconds && !showingTimer && { fontSize: 56 },
              fontStyle,
            ]}
          >
            {heroTime}
          </AppText>
          {!showingTimer && !aod.use24Hour && (
            <AppText variant="caption" weight="bold" color="#71717a" style={styles.meridiem}>
              {meridiem}
            </AppText>
          )}
        </View>
        <AcousticHorizonWave accent={primaryAccent} isPlaying={isPlaying} />
      </View>
    );
  }

  // 7. FREE: Stacked Bold with Vertical Accent Rail
  if (aod.styleId === 'stacked') {
    return (
      <View style={styles.stackedOuter}>
        <View style={[styles.stackedRail, { backgroundColor: primaryAccent }]} />
        <View style={styles.stackedWrap}>
          <AppText
            variant="display"
            color={clockColor}
            style={[styles.stackedDigit, isWide && styles.stackedDigitWide, fontStyle]}
          >
            {splitA}
          </AppText>
          <AppText
            variant="display"
            color={primaryAccent}
            style={[styles.stackedDigit, isWide && styles.stackedDigitWide, fontStyle]}
          >
            {splitB}
          </AppText>
        </View>
      </View>
    );
  }

  // 8. FREE: Terminal Mono with Blinking Cursor
  if (aod.styleId === 'retro_mono') {
    return (
      <View style={styles.terminalWrap}>
        <View style={styles.inlineRow}>
          <AppText
            variant="display"
            color={clockColor}
            style={[
              styles.heroClock,
              isWide && styles.heroClockWide,
              aod.showSeconds && !showingTimer && { fontSize: 54 },
              fontStyle,
            ]}
          >
            {heroTime}
          </AppText>
          <Animated.View
            style={[
              styles.terminalCursor,
              { backgroundColor: primaryAccent, opacity: colonAnim },
            ]}
          />
        </View>
      </View>
    );
  }

  // 9 & 10. FREE: Pure Minimal & Editorial Serif (with pulsing colon + live second hairline)
  return (
    <View style={styles.minimalWrap}>
      <View style={styles.inlineRow}>
        <AppText
          variant="display"
          color={clockColor}
          style={[
            styles.heroClock,
            isWide && styles.heroClockWide,
            aod.showSeconds && !showingTimer && { fontSize: 58 },
            fontStyle,
          ]}
        >
          {splitA}
        </AppText>
        <Animated.View style={{ opacity: colonAnim }}>
          <AppText
            variant="display"
            color={aod.styleId === 'classic_serif' ? primaryAccent : clockColor}
            style={[
              styles.heroClock,
              isWide && styles.heroClockWide,
              aod.showSeconds && !showingTimer && { fontSize: 58 },
              { marginHorizontal: 1 },
            ]}
          >
            :
          </AppText>
        </Animated.View>
        <AppText
          variant="display"
          color={clockColor}
          style={[
            styles.heroClock,
            isWide && styles.heroClockWide,
            aod.showSeconds && !showingTimer && { fontSize: 58 },
            fontStyle,
          ]}
        >
          {splitB}
        </AppText>
        {!showingTimer && aod.showSeconds && (
          <AppText
            variant="h2"
            color="#71717a"
            style={[fontStyle, { marginLeft: 6, marginBottom: 10 }]}
          >
            {ss}
          </AppText>
        )}
        {!showingTimer && !aod.use24Hour && (
          <AppText variant="caption" weight="bold" color="#71717a" style={styles.meridiem}>
            {meridiem}
          </AppText>
        )}
      </View>

      {/* Subtle 60-second sweep hairline on Pure Minimal */}
      {aod.styleId === 'minimal' && !showingTimer && (
        <View style={styles.secTrack}>
          <View
            style={[
              styles.secFill,
              {
                width: `${(secondsNum / 59) * 100}%`,
                backgroundColor: primaryAccent,
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  meridiem: {
    marginLeft: 6,
    marginBottom: 14,
    letterSpacing: 1,
  },
  heroClock: {
    fontSize: 78,
    letterSpacing: -3,
  },
  heroClockWide: {
    fontSize: 104,
    letterSpacing: -4,
  },

  // Minimal
  minimalWrap: {
    alignItems: 'center',
    gap: 10,
  },
  secTrack: {
    width: 110,
    height: 2,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  secFill: {
    height: '100%',
    borderRadius: 99,
  },

  // Stacked
  stackedOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  stackedRail: {
    width: 4,
    height: 136,
    borderRadius: 99,
    opacity: 0.75,
  },
  stackedWrap: {
    alignItems: 'center',
  },
  stackedDigit: {
    fontSize: 90,
    lineHeight: 88,
  },
  stackedDigitWide: {
    fontSize: 110,
    lineHeight: 106,
  },

  // Terminal Mono
  terminalWrap: {
    alignItems: 'center',
  },
  terminalCursor: {
    width: 12,
    height: 50,
    borderRadius: 2,
    marginLeft: 8,
    marginBottom: 12,
  },

  // Mechanical Split-Flap Tiles
  flipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flipGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  flipTile: {
    width: 62,
    height: 92,
    borderRadius: 14,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.11)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flipTileCompact: {
    width: 46,
    height: 68,
    borderRadius: 11,
  },
  flipTopHalf: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255,255,255,0.035)',
  },
  flipBottomHalf: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  flipHinge: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#000000',
    zIndex: 4,
  },
  flipPin: {
    position: 'absolute',
    width: 3,
    height: 10,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    zIndex: 5,
  },
  flipDigit: {
    fontSize: 54,
    zIndex: 2,
  },
  flipDigitCompact: {
    fontSize: 38,
  },
  flipColon: {
    fontSize: 44,
    marginBottom: 6,
  },

  // Dot-Matrix LED
  matrixWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    overflow: 'hidden',
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matrixScanline: {
    position: 'absolute',
    left: -12,
    right: -12,
    height: 12,
    borderRadius: 99,
  },

  // Eclipse Halo & Astral Orbit
  haloStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloOuterGlow: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  haloSweepOrb: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
    elevation: 4,
  },
  orbitCircle: {
    position: 'absolute',
    borderWidth: 1,
  },
  satOrb: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  satSmall: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },

  // Neon Pulse Frame
  neonFrame: {
    paddingHorizontal: 28,
    paddingVertical: 18,
    borderRadius: 28,
    borderWidth: 1.5,
    backgroundColor: 'rgba(0,0,0,0.6)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 6,
  },

  // Horizon Wave Split
  horizonWrap: {
    alignItems: 'center',
    gap: 14,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 24,
  },
  waveBar: {
    width: 3.5,
    height: 22,
    borderRadius: 99,
  },
});