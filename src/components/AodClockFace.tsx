import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, type TextStyle, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { FONTS, type AodConfig, type AodFontId } from '../constants/mixerData';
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
  isLandscape?: boolean;
  maxWidth?: number;
  maxHeight?: number;
}

const USE_NATIVE = Platform.OS !== 'web';

/** Shared lighter typography resolver (overrides AppText display's ExtraBold on Android/iOS) */
export function resolveAodFontStyle(fontId: AodFontId): TextStyle {
  switch (fontId) {
    case 'mono':
      return {
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
        fontWeight: '400',
        letterSpacing: -1.5,
      };
    case 'serif':
      return {
        fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
        fontWeight: '400',
        letterSpacing: -1,
      };
    case 'condensed':
      return {
        fontFamily: FONTS.semiBold,
        fontWeight: '600',
        letterSpacing: -3.2,
      };
    case 'sans':
    default:
      return {
        fontFamily: FONTS.regular,
        fontWeight: '400',
        letterSpacing: -2.6,
      };
  }
}

/** 5x7 LED Dot-Matrix bitmaps for Matrix Grid AOD style */
export const DOT_MATRIX_FONT: Record<string, string[]> = {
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

const WAVE_HEIGHTS = [0.24, 0.5, 0.82, 0.42, 0.94, 0.62, 1.0, 0.6, 0.88, 0.4, 0.76, 0.46, 0.26];

/** Proportional star positions around Astral Orbit (never clips at any screen size) */
const ASTRAL_STARS_REL = [
  { rx: -0.45, ry: -0.34, size: 2.5 },
  { rx: 0.44, ry: -0.3, size: 2.2 },
  { rx: -0.47, ry: 0.28, size: 2.2 },
  { rx: 0.46, ry: 0.34, size: 3 },
  { rx: -0.14, ry: -0.48, size: 2 },
  { rx: 0.18, ry: 0.47, size: 2.2 },
];

/** Single mechanical 3D split-flap tile that flips smoothly when its digit changes */
const FlipDigitTile = React.memo(function FlipDigitTile({
  char,
  color,
  fontStyle,
  tileW,
  tileH,
  fontSize,
}: {
  char: string;
  color: string;
  fontStyle: TextStyle;
  tileW: number;
  tileH: number;
  fontSize: number;
}) {
  const [shown, setShown] = useState(char);
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (char === shown) return;

    Animated.timing(flipAnim, {
      toValue: 1,
      duration: 135,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start(() => {
      setShown(char);
      flipAnim.setValue(-1);
      Animated.spring(flipAnim, {
        toValue: 0,
        friction: 8,
        tension: 95,
        useNativeDriver: USE_NATIVE,
      }).start();
    });
  }, [char, shown, flipAnim]);

  const rotateX = flipAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['78deg', '0deg', '-78deg'],
  });

  return (
    <Animated.View
      style={[
        styles.flipTile,
        {
          width: tileW,
          height: tileH,
          borderRadius: Math.round(tileW * 0.22),
          transform: [{ perspective: 420 }, { rotateX }],
        },
      ]}
    >
      <View style={styles.flipTopHalf} />
      <View style={styles.flipBottomHalf} />
      <View style={styles.flipHinge} />
      <AppText
        variant="display"
        color={color}
        style={[
          fontStyle,
          {
            fontSize,
            lineHeight: Math.round(fontSize * 1.12),
            letterSpacing: 0,
            zIndex: 2,
          },
        ]}
      >
        {shown}
      </AppText>
    </Animated.View>
  );
});

/** Single-SVG 5x7 LED Dot-Matrix clock (zero nested View overhead, scales cleanly to any width) */
const DotMatrixClock = React.memo(function DotMatrixClock({
  text,
  accent,
  clockColor,
  maxWidth,
  maxHeight,
}: {
  text: string;
  accent: string;
  clockColor: string;
  maxWidth: number;
  maxHeight: number;
}) {
  const chars = text.split('');
  const totalUnits = chars.reduce((sum, ch) => sum + (ch === ':' ? 3 : 5), 0);
  const charGapUnits = 1.6;
  const widthUnits = totalUnits + Math.max(0, chars.length - 1) * charGapUnits;
  const pitchByWidth = (maxWidth - 16) / widthUnits;
  const pitchByHeight = (maxHeight - 24) / 7;
  const pitch = Math.max(4.5, Math.min(12.5, pitchByWidth, pitchByHeight));
  const radius = pitch * 0.36;

  const svgWidth = Math.ceil(widthUnits * pitch);
  const svgHeight = Math.ceil(7 * pitch);

  const circles = useMemo(() => {
    const list: { key: string; cx: number; cy: number; fill: string; opacity: number }[] = [];
    let xCursor = 0;

    chars.forEach((ch, charIdx) => {
      const glyph = DOT_MATRIX_FONT[ch] ?? DOT_MATRIX_FONT['0'];
      const cols = glyph[0].length;
      const isColon = ch === ':';

      for (let r = 0; r < glyph.length; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = glyph[r][c] === '1';
          list.push({
            key: `${charIdx}-${r}-${c}`,
            cx: (xCursor + c + 0.5) * pitch,
            cy: (r + 0.5) * pitch,
            fill: lit ? (isColon ? accent : clockColor) : '#ffffff',
            opacity: lit ? 1 : 0.06,
          });
        }
      }
      xCursor += cols + charGapUnits;
    });

    return list;
  }, [chars, pitch, accent, clockColor]);

  return (
    <View style={styles.matrixWrap}>
      <Svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
        {circles.map((dot) => (
          <Circle
            key={dot.key}
            cx={dot.cx}
            cy={dot.cy}
            r={radius}
            fill={dot.fill}
            opacity={dot.opacity}
          />
        ))}
      </Svg>
    </View>
  );
});

/** Single-SVG Hybrid 60-Tick Watch Bezel + Digital Readout */
const EclipseHaloClock = React.memo(function EclipseHaloClock({
  heroTime,
  secondsNum,
  showingTimer,
  timerProgress,
  primaryAccent,
  clockColor,
  fontStyle,
  showSeconds,
  size,
}: {
  heroTime: string;
  secondsNum: number;
  showingTimer: boolean;
  timerProgress: number;
  primaryAccent: string;
  clockColor: string;
  fontStyle: TextStyle;
  showSeconds: boolean;
  size: number;
}) {
  const center = size / 2;
  const outerR = size / 2 - 4;
  const innerMajor = outerR - 10;
  const innerMinor = outerR - 5;

  const tickCoords = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const rad = ((i * 6 - 90) * Math.PI) / 180;
      const major = i % 5 === 0;
      const rIn = major ? innerMajor : innerMinor;
      return {
        i,
        major,
        x1: center + rIn * Math.cos(rad),
        y1: center + rIn * Math.sin(rad),
        x2: center + outerR * Math.cos(rad),
        y2: center + outerR * Math.sin(rad),
      };
    });
  }, [center, outerR, innerMajor, innerMinor]);

  const activeTick = showingTimer ? Math.round(timerProgress * 59) : secondsNum;
  const orbAngleRad = (((showingTimer ? timerProgress * 360 : secondsNum * 6) - 90) * Math.PI) / 180;
  const orbX = center + (outerR - 2) * Math.cos(orbAngleRad);
  const orbY = center + (outerR - 2) * Math.sin(orbAngleRad);

  const digitSize = Math.round(
    showSeconds && !showingTimer ? size * 0.175 : size * 0.245
  );

  return (
    <View style={[styles.haloStage, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={StyleSheet.absoluteFill}
      >
        {/* Hairline outer ring */}
        <Circle
          cx={center}
          cy={center}
          r={outerR + 2}
          stroke={primaryAccent}
          strokeWidth={1}
          strokeOpacity={0.22}
          fill="none"
        />

        {/* 60 precision radial ticks */}
        {tickCoords.map((t) => {
          const isLit = showingTimer ? t.i <= activeTick : t.i === activeTick;
          return (
            <Line
              key={t.i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={isLit ? primaryAccent : '#ffffff'}
              strokeWidth={isLit ? 2.4 : t.major ? 1.8 : 1.1}
              strokeOpacity={isLit ? 1 : t.major ? 0.32 : 0.12}
              strokeLinecap="round"
            />
          );
        })}

        {/* Active sweeping orb */}
        <Circle cx={orbX} cy={orbY} r={3.6} fill={primaryAccent} />
      </Svg>

      <AppText
        variant="display"
        color={clockColor}
        style={[
          fontStyle,
          {
            fontSize: digitSize,
            lineHeight: Math.round(digitSize * 1.12),
          },
        ]}
      >
        {heroTime}
      </AppText>
    </View>
  );
});

/** 13-Bar Acoustic Wave Horizon Divider */
const AcousticHorizonWave = React.memo(function AcousticHorizonWave({
  accent,
  isPlaying,
}: {
  accent: string;
  isPlaying: boolean;
}) {
  const barAnims = useRef(WAVE_HEIGHTS.map(() => new Animated.Value(0.18))).current;

  useEffect(() => {
    if (!isPlaying) {
      barAnims.forEach((a) =>
        Animated.timing(a, {
          toValue: 0.16,
          duration: 320,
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
            duration: 540 + (i % 3) * 140,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(anim, {
            toValue: 0.18,
            duration: 540 + (i % 3) * 140,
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
});

export const AodClockFace = React.memo(function AodClockFace({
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
  isLandscape = false,
  maxWidth = 340,
  maxHeight = 260,
}: AodClockFaceProps) {
  const colonAnim = useRef(new Animated.Value(1)).current;
  const orbitOuter = useRef(new Animated.Value(0)).current;
  const orbitInner = useRef(new Animated.Value(0)).current;
  const neonBreath = useRef(new Animated.Value(0)).current;

  const needsPulse =
    aod.styleId === 'minimal' ||
    aod.styleId === 'classic_serif' ||
    aod.styleId === 'retro_mono' ||
    aod.styleId === 'neon_pulse' ||
    aod.styleId === 'flip_desk' ||
    aod.styleId === 'astral_dot';

  useEffect(() => {
    if (!needsPulse) {
      colonAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(colonAnim, {
          toValue: 0.3,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(colonAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [needsPulse, colonAnim]);

  useEffect(() => {
    if (aod.styleId !== 'astral_dot') return;
    orbitOuter.setValue(0);
    orbitInner.setValue(0);

    const l1 = Animated.loop(
      Animated.timing(orbitOuter, {
        toValue: 1,
        duration: 34000,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE,
      })
    );
    const l2 = Animated.loop(
      Animated.timing(orbitInner, {
        toValue: 1,
        duration: 22000,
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

  useEffect(() => {
    if (aod.styleId !== 'neon_pulse') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(neonBreath, {
          toValue: 1,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(neonBreath, {
          toValue: 0,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [aod.styleId, neonBreath]);

  const fontStyle = useMemo(() => resolveAodFontStyle(aod.fontId), [aod.fontId]);
  const showSec = !showingTimer && aod.showSeconds;
  const heroTime = showingTimer ? timerFormatted : showSec ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  const [splitA, splitB] = showingTimer ? timerFormatted.split(':') : [hh, mm];
  const secondsNum = Number(ss) || 0;

  // Responsive hero font size bounded cleanly by both available width & height
  const baseHeroSize = useMemo(() => {
    const target = isLandscape ? 92 : isWide ? 96 : 78;
    const byHeight = Math.floor(maxHeight * 0.56);
    const byWidth = Math.floor(maxWidth / (showSec ? 4.9 : 3.45));
    return Math.max(40, Math.min(target, byHeight, byWidth));
  }, [isLandscape, isWide, maxHeight, maxWidth, showSec]);

  const circleSize = useMemo(
    () => Math.max(168, Math.min(isLandscape ? 230 : isWide ? 286 : 254, maxWidth, maxHeight)),
    [isLandscape, isWide, maxWidth, maxHeight]
  );

  // 1. PRO: Retro Mechanical Split-Flap Tiles
  if (aod.styleId === 'flip_desk') {
    const count = showSec ? 6 : 4;
    const maxTileW = Math.floor((maxWidth - (showSec ? 54 : 34)) / count);
    const maxTileH = Math.floor(maxHeight * 0.72);
    const tileW = Math.max(38, Math.min(isLandscape ? 70 : 62, maxTileW, Math.floor(maxTileH * 0.68)));
    const tileH = Math.round(tileW * 1.44);
    const digitFont = Math.round(tileW * 0.84);

    return (
      <View style={styles.flipContainer}>
        <View style={styles.flipGroup}>
          <FlipDigitTile char={splitA[0] ?? '0'} color={clockColor} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
          <FlipDigitTile char={splitA[1] ?? '0'} color={clockColor} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
        </View>

        <Animated.View style={{ opacity: colonAnim }}>
          <AppText variant="display" color={primaryAccent} style={[fontStyle, { fontSize: Math.round(digitFont * 0.8), letterSpacing: 0 }]}>
            :
          </AppText>
        </Animated.View>

        <View style={styles.flipGroup}>
          <FlipDigitTile char={splitB[0] ?? '0'} color={clockColor} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
          <FlipDigitTile char={splitB[1] ?? '0'} color={clockColor} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
        </View>

        {showSec && (
          <>
            <Animated.View style={{ opacity: colonAnim }}>
              <AppText variant="h2" color="#52525b">
                :
              </AppText>
            </Animated.View>
            <View style={styles.flipGroup}>
              <FlipDigitTile char={ss[0] ?? '0'} color={primaryAccent} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
              <FlipDigitTile char={ss[1] ?? '0'} color={primaryAccent} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
            </View>
          </>
        )}
      </View>
    );
  }

  // 2. PRO: LED Dot-Matrix Grid (SVG)
  if (aod.styleId === 'cyber_matrix') {
    return (
      <DotMatrixClock
        text={heroTime}
        accent={primaryAccent}
        clockColor={clockColor}
        maxWidth={maxWidth}
        maxHeight={maxHeight}
      />
    );
  }

  // 3. PRO: Eclipse Halo Watch Face (SVG)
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
        size={circleSize}
      />
    );
  }

  // 4. PRO: Astral Dual-Orbit Celestial AOD
  if (aod.styleId === 'astral_dot') {
    const outerSize = circleSize;
    const innerSize = Math.round(outerSize * 0.77);
    const digitSize = Math.round(showSec ? outerSize * 0.175 : outerSize * 0.245);

    return (
      <View style={[styles.haloStage, { width: outerSize, height: outerSize }]}>
        {ASTRAL_STARS_REL.map((st, idx) => (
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
                inputRange: [0.3, 1],
                outputRange: idx % 2 === 0 ? [0.16, 0.65] : [0.55, 0.16],
              }),
              transform: [
                { translateX: st.rx * outerSize },
                { translateY: st.ry * outerSize },
              ],
            }}
          />
        ))}

        {/* Outer dashed clockwise orbit */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbitCircle,
            {
              width: outerSize - 6,
              height: outerSize - 6,
              borderRadius: (outerSize - 6) / 2,
              borderColor: `${primaryAccent}38`,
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
              { left: (outerSize - 6) / 2 - 4, top: -4, backgroundColor: primaryAccent },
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
              borderColor: 'rgba(255,255,255,0.14)',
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
            fontStyle,
            {
              fontSize: digitSize,
              lineHeight: Math.round(digitSize * 1.12),
            },
          ]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  // 5. PRO: Neon Glow Breathing Frame
  if (aod.styleId === 'neon_pulse') {
    const neonSize = Math.round(baseHeroSize * 0.92);
    return (
      <Animated.View
        style={[
          styles.neonFrame,
          {
            borderColor: `${primaryAccent}AA`,
            shadowColor: primaryAccent,
            paddingHorizontal: isLandscape ? 32 : 24,
            paddingVertical: isLandscape ? 14 : 16,
            transform: [
              {
                scale: neonBreath.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.99, 1.015],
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
              fontStyle,
              {
                fontSize: neonSize,
                lineHeight: Math.round(neonSize * 1.08),
                textShadowColor: primaryAccent,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 18,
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
                fontStyle,
                {
                  fontSize: neonSize,
                  lineHeight: Math.round(neonSize * 1.08),
                  marginHorizontal: 2,
                },
              ]}
            >
              :
            </AppText>
          </Animated.View>
          <AppText
            variant="display"
            color={primaryAccent}
            style={[
              fontStyle,
              {
                fontSize: neonSize,
                lineHeight: Math.round(neonSize * 1.08),
                textShadowColor: primaryAccent,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 18,
              },
            ]}
          >
            {splitB}
          </AppText>
          {showSec && (
            <AppText
              variant="h2"
              color="#a1a1aa"
              style={[
                fontStyle,
                { fontSize: Math.round(neonSize * 0.34), marginLeft: 6, marginBottom: 8 },
              ]}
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
              fontStyle,
              { fontSize: baseHeroSize, lineHeight: Math.round(baseHeroSize * 1.08) },
            ]}
          >
            {heroTime}
          </AppText>
          {!showingTimer && !aod.use24Hour && (
            <AppText variant="caption" weight="semiBold" color="#71717a" style={styles.meridiem}>
              {meridiem}
            </AppText>
          )}
        </View>
        <AcousticHorizonWave accent={primaryAccent} isPlaying={isPlaying} />
      </View>
    );
  }

  // 7. FREE: Stacked with Vertical Accent Rail (auto-fits landscape & customizing height)
  if (aod.styleId === 'stacked') {
    const stackedSize = Math.max(
      52,
      Math.min(isLandscape ? 82 : isWide ? 102 : 90, Math.floor((maxHeight - 16) / 2))
    );
    const stackedLine = Math.round(stackedSize * 0.96);

    return (
      <View style={styles.stackedOuter}>
        <View
          style={[
            styles.stackedRail,
            { backgroundColor: primaryAccent, height: Math.round(stackedLine * 1.72) },
          ]}
        />
        <View style={styles.stackedWrap}>
          <AppText
            variant="display"
            color={clockColor}
            style={[fontStyle, { fontSize: stackedSize, lineHeight: stackedLine }]}
          >
            {splitA}
          </AppText>
          <AppText
            variant="display"
            color={primaryAccent}
            style={[fontStyle, { fontSize: stackedSize, lineHeight: stackedLine }]}
          >
            {splitB}
          </AppText>
        </View>
      </View>
    );
  }

  // 8. FREE: Terminal Mono with Sleek Blinking Cursor
  if (aod.styleId === 'retro_mono') {
    const monoSize = Math.round(baseHeroSize * 0.92);
    return (
      <View style={styles.terminalWrap}>
        <View style={styles.inlineRow}>
          <AppText
            variant="display"
            color={clockColor}
            style={[fontStyle, { fontSize: monoSize, lineHeight: Math.round(monoSize * 1.08) }]}
          >
            {heroTime}
          </AppText>
          <Animated.View
            style={[
              styles.terminalCursor,
              {
                height: Math.round(monoSize * 0.68),
                backgroundColor: primaryAccent,
                opacity: colonAnim,
              },
            ]}
          />
        </View>
      </View>
    );
  }

  // 9 & 10. FREE: Pure Minimal & Editorial Serif
  return (
    <View style={styles.minimalWrap}>
      <View style={styles.inlineRow}>
        <AppText
          variant="display"
          color={clockColor}
          style={[
            fontStyle,
            { fontSize: baseHeroSize, lineHeight: Math.round(baseHeroSize * 1.08) },
          ]}
        >
          {splitA}
        </AppText>
        <Animated.View style={{ opacity: colonAnim }}>
          <AppText
            variant="display"
            color={aod.styleId === 'classic_serif' ? primaryAccent : clockColor}
            style={[
              fontStyle,
              {
                fontSize: baseHeroSize,
                lineHeight: Math.round(baseHeroSize * 1.08),
                marginHorizontal: 1,
              },
            ]}
          >
            :
          </AppText>
        </Animated.View>
        <AppText
          variant="display"
          color={clockColor}
          style={[
            fontStyle,
            { fontSize: baseHeroSize, lineHeight: Math.round(baseHeroSize * 1.08) },
          ]}
        >
          {splitB}
        </AppText>
        {showSec && (
          <AppText
            variant="h2"
            color="#71717a"
            style={[
              fontStyle,
              { fontSize: Math.round(baseHeroSize * 0.34), marginLeft: 6, marginBottom: 10 },
            ]}
          >
            {ss}
          </AppText>
        )}
        {!showingTimer && !aod.use24Hour && (
          <AppText variant="caption" weight="semiBold" color="#71717a" style={styles.meridiem}>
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
});

const styles = StyleSheet.create({
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  meridiem: {
    marginLeft: 6,
    marginBottom: 12,
    letterSpacing: 1,
  },

  // Minimal
  minimalWrap: {
    alignItems: 'center',
    gap: 10,
  },
  secTrack: {
    width: 96,
    height: 2,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.09)',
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
    gap: 14,
  },
  stackedRail: {
    width: 3,
    borderRadius: 99,
    opacity: 0.78,
  },
  stackedWrap: {
    alignItems: 'center',
  },

  // Terminal Mono
  terminalWrap: {
    alignItems: 'center',
  },
  terminalCursor: {
    width: 6,
    borderRadius: 2,
    marginLeft: 7,
    marginBottom: 10,
  },

  // Mechanical Split-Flap Tiles
  flipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  flipGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  flipTile: {
    backgroundColor: '#0E0E11',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.11)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flipTopHalf: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255,255,255,0.03)',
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
    height: 1.5,
    backgroundColor: '#000000',
    zIndex: 4,
  },

  // Dot-Matrix LED
  matrixWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },

  // Eclipse Halo & Astral Orbit
  haloStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitCircle: {
    position: 'absolute',
    borderWidth: 1,
  },
  satOrb: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  satSmall: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },

  // Neon Pulse Frame
  neonFrame: {
    borderRadius: 26,
    borderWidth: 1.25,
    backgroundColor: 'rgba(0,0,0,0.35)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 4,
  },

  // Horizon Wave Split
  horizonWrap: {
    alignItems: 'center',
    gap: 12,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 20,
  },
  waveBar: {
    width: 3,
    height: 18,
    borderRadius: 99,
  },
});