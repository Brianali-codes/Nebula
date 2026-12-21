import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, type TextStyle, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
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
  conservePower?: boolean;
}

const USE_NATIVE = Platform.OS !== 'web';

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

const SEVEN_SEG_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
};

const ROMAN_NUMERALS = [
  '0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  'XXI', 'XXII', 'XXIII', 'XXIV',
];

function toRoman(numStr: string): string {
  const n = parseInt(numStr, 10);
  if (Number.isNaN(n) || n < 0 || n >= ROMAN_NUMERALS.length) return numStr;
  return ROMAN_NUMERALS[n];
}

const WAVE_HEIGHTS = [0.24, 0.5, 0.82, 0.42, 0.94, 0.62, 1.0, 0.6, 0.88, 0.4, 0.76, 0.46, 0.26];
const FLANK_BARS = [0.42, 0.88, 0.56, 0.96];

const ASTRAL_STARS_REL = [
  { rx: -0.45, ry: -0.34, size: 2.5 },
  { rx: 0.44, ry: -0.3, size: 2.2 },
  { rx: -0.47, ry: 0.28, size: 2.2 },
  { rx: 0.46, ry: 0.34, size: 3 },
  { rx: -0.14, ry: -0.48, size: 2 },
  { rx: 0.18, ry: 0.47, size: 2.2 },
];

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
  const pitch = Math.max(
    4.5,
    Math.min(12.5, (maxWidth - 16) / widthUnits, (maxHeight - 24) / 7)
  );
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

const SevenSegmentClock = React.memo(function SevenSegmentClock({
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
  const unitW =
    chars.reduce((acc, c) => acc + (c === ':' ? 14 : 44), 0) +
    Math.max(0, chars.length - 1) * 10;
  const scale = Math.min(1.25, (maxWidth - 16) / unitW, (maxHeight - 20) / 76);
  const svgW = Math.ceil(unitW * scale);
  const svgH = Math.ceil(76 * scale);

  let x = 0;
  const elements: React.ReactNode[] = [];

  chars.forEach((ch, i) => {
    if (ch === ':') {
      const cx = (x + 7) * scale;
      elements.push(
        <Circle key={`c1-${i}`} cx={cx} cy={24 * scale} r={3.4 * scale} fill={accent} />,
        <Circle key={`c2-${i}`} cx={cx} cy={52 * scale} r={3.4 * scale} fill={accent} />
      );
      x += 24;
      return;
    }

    const mask = SEVEN_SEG_MAP[ch] ?? SEVEN_SEG_MAP['0'];
    const t = 6 * scale;
    const ox = x * scale;
    const segs = [
      { x: ox + 7 * scale, y: 2 * scale, w: 30 * scale, h: t },
      { x: ox + 36 * scale, y: 8 * scale, w: t, h: 27 * scale },
      { x: ox + 36 * scale, y: 41 * scale, w: t, h: 27 * scale },
      { x: ox + 7 * scale, y: 68 * scale, w: 30 * scale, h: t },
      { x: ox + 2 * scale, y: 41 * scale, w: t, h: 27 * scale },
      { x: ox + 2 * scale, y: 8 * scale, w: t, h: 27 * scale },
      { x: ox + 7 * scale, y: 35 * scale, w: 30 * scale, h: t },
    ];

    segs.forEach((s, si) => {
      const lit = mask[si] === 1;
      elements.push(
        <Rect
          key={`${i}-${si}`}
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={t / 2}
          fill={lit ? clockColor : '#ffffff'}
          opacity={lit ? 0.96 : 0.06}
        />
      );
    });
    x += 54;
  });

  return (
    <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
      {elements}
    </Svg>
  );
});

const EclipseHaloClock = React.memo(function EclipseHaloClock({
  heroTime,
  minutesNum,
  secondsNum,
  trackSeconds,
  showingTimer,
  timerProgress,
  primaryAccent,
  clockColor,
  fontStyle,
  showSeconds,
  size,
}: {
  heroTime: string;
  minutesNum: number;
  secondsNum: number;
  trackSeconds: boolean;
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

  const tickCoords = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => {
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
      }),
    [center, outerR, innerMajor, innerMinor]
  );

  const dialIndex = trackSeconds ? secondsNum : minutesNum;
  const activeTick = showingTimer ? Math.round(timerProgress * 59) : dialIndex;
  const orbAngleRad =
    (((showingTimer ? timerProgress * 360 : dialIndex * 6) - 90) * Math.PI) / 180;
  const orbX = center + (outerR - 2) * Math.cos(orbAngleRad);
  const orbY = center + (outerR - 2) * Math.sin(orbAngleRad);
  const digitSize = Math.round(showSeconds && !showingTimer ? size * 0.175 : size * 0.245);

  return (
    <View style={[styles.haloStage, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={StyleSheet.absoluteFill}
      >
        <Circle
          cx={center}
          cy={center}
          r={outerR + 2}
          stroke={primaryAccent}
          strokeWidth={1}
          strokeOpacity={0.22}
          fill="none"
        />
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
        <Circle cx={orbX} cy={orbY} r={3.6} fill={primaryAccent} />
      </Svg>

      <AppText
        variant="display"
        color={clockColor}
        style={[
          fontStyle,
          { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.12) },
        ]}
      >
        {heroTime}
      </AppText>
    </View>
  );
});

const BauhausAnalogClock = React.memo(function BauhausAnalogClock({
  hoursNum,
  minutesNum,
  secondsNum,
  showSeconds,
  primaryAccent,
  clockColor,
  size,
}: {
  hoursNum: number;
  minutesNum: number;
  secondsNum: number;
  showSeconds: boolean;
  primaryAccent: string;
  clockColor: string;
  size: number;
}) {
  const c = size / 2;
  const r = size / 2 - 8;
  const hourDeg = ((hoursNum % 12) + minutesNum / 60) * 30;
  const minDeg = (minutesNum + secondsNum / 60) * 6;
  const secDeg = secondsNum * 6;

  const pt = (deg: number, len: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: c + len * Math.cos(rad), y: c + len * Math.sin(rad) };
  };

  const hEnd = pt(hourDeg, r * 0.5);
  const mEnd = pt(minDeg, r * 0.76);
  const sEnd = pt(secDeg, r * 0.84);

  return (
    <View style={[styles.haloStage, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={1.5}
          fill="none"
        />
        {Array.from({ length: 12 }, (_, i) => {
          const major = i % 3 === 0;
          const p1 = pt(i * 30, r - (major ? 12 : 6));
          const p2 = pt(i * 30, r - 2);
          return (
            <Line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={major ? primaryAccent : '#ffffff'}
              strokeWidth={major ? 2.4 : 1.3}
              strokeOpacity={major ? 0.9 : 0.35}
              strokeLinecap="round"
            />
          );
        })}
        <Line x1={c} y1={c} x2={hEnd.x} y2={hEnd.y} stroke={clockColor} strokeWidth={4} strokeLinecap="round" />
        <Line x1={c} y1={c} x2={mEnd.x} y2={mEnd.y} stroke={clockColor} strokeWidth={2.5} strokeLinecap="round" />
        {showSeconds && (
          <Line x1={c} y1={c} x2={sEnd.x} y2={sEnd.y} stroke={primaryAccent} strokeWidth={1.4} strokeLinecap="round" />
        )}
        <Circle cx={c} cy={c} r={4.2} fill={primaryAccent} />
      </Svg>
    </View>
  );
});

const PolarRingsClock = React.memo(function PolarRingsClock({
  heroTime,
  hoursNum,
  minutesNum,
  secondsNum,
  showingTimer,
  timerProgress,
  primaryAccent,
  clockColor,
  fontStyle,
  size,
}: {
  heroTime: string;
  hoursNum: number;
  minutesNum: number;
  secondsNum: number;
  showingTimer: boolean;
  timerProgress: number;
  primaryAccent: string;
  clockColor: string;
  fontStyle: TextStyle;
  size: number;
}) {
  const c = size / 2;
  const rings = [
    { r: size * 0.45, pct: showingTimer ? timerProgress : (hoursNum % 12 || 12) / 12, color: primaryAccent, w: 4 },
    { r: size * 0.38, pct: showingTimer ? timerProgress : Math.max(0.03, minutesNum / 60), color: '#38bdf8', w: 3.2 },
    { r: size * 0.315, pct: showingTimer ? timerProgress : Math.max(0.03, secondsNum / 60), color: '#ffffff', w: 2.2 },
  ];
  const digitSize = Math.round(size * 0.19);

  return (
    <View style={[styles.haloStage, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={StyleSheet.absoluteFill}
      >
        {rings.map((rg, idx) => {
          const circ = 2 * Math.PI * rg.r;
          const dashOffset = circ * (1 - Math.max(0.02, Math.min(1, rg.pct)));
          return (
            <React.Fragment key={idx}>
              <Circle
                cx={c}
                cy={c}
                r={rg.r}
                stroke="#ffffff"
                strokeOpacity={0.08}
                strokeWidth={rg.w}
                fill="none"
              />
              <Circle
                cx={c}
                cy={c}
                r={rg.r}
                stroke={rg.color}
                strokeOpacity={idx === 2 ? 0.55 : 0.92}
                strokeWidth={rg.w}
                strokeDasharray={`${circ} ${circ}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                rotation={-90}
                origin={`${c}, ${c}`}
                fill="none"
              />
            </React.Fragment>
          );
        })}
      </Svg>
      <AppText
        variant="display"
        color={clockColor}
        style={[
          fontStyle,
          { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.1) },
        ]}
      >
        {heroTime}
      </AppText>
    </View>
  );
});

const AcousticHorizonWave = React.memo(function AcousticHorizonWave({
  accent,
  isPlaying,
  conservePower,
}: {
  accent: string;
  isPlaying: boolean;
  conservePower: boolean;
}) {
  const barAnims = useRef(WAVE_HEIGHTS.map(() => new Animated.Value(0.18))).current;

  useEffect(() => {
    if (!isPlaying || conservePower) {
      barAnims.forEach((a, i) => {
        a.stopAnimation();
        Animated.timing(a, {
          toValue: isPlaying ? Math.max(0.22, WAVE_HEIGHTS[i] * 0.58) : 0.16,
          duration: 320,
          useNativeDriver: USE_NATIVE,
        }).start();
      });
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
  }, [isPlaying, conservePower, barAnims]);

  return (
    <View style={styles.waveRow}>
      {barAnims.map((anim, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.waveBar,
            { backgroundColor: accent, transform: [{ scaleY: anim }] },
          ]}
        />
      ))}
    </View>
  );
});

const FlankingEqualizer = React.memo(function FlankingEqualizer({
  accent,
  isPlaying,
  conservePower,
}: {
  accent: string;
  isPlaying: boolean;
  conservePower: boolean;
}) {
  const anims = useRef(FLANK_BARS.map(() => new Animated.Value(0.25))).current;

  useEffect(() => {
    if (!isPlaying || conservePower) {
      anims.forEach((a, i) => {
        a.stopAnimation();
        Animated.timing(a, {
          toValue: isPlaying ? FLANK_BARS[i] * 0.55 : 0.2,
          duration: 280,
          useNativeDriver: USE_NATIVE,
        }).start();
      });
      return;
    }
    const loops = anims.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 110),
          Animated.timing(anim, {
            toValue: FLANK_BARS[i],
            duration: 460 + i * 70,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(anim, {
            toValue: 0.22,
            duration: 460 + i * 70,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [isPlaying, conservePower, anims]);

  return (
    <View style={styles.flankRow}>
      {anims.map((anim, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.flankBar,
            { backgroundColor: accent, transform: [{ scaleY: anim }] },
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
  conservePower = false,
}: AodClockFaceProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const colonAnim = useRef(new Animated.Value(1)).current;
  const orbitOuter = useRef(new Animated.Value(0)).current;
  const orbitInner = useRef(new Animated.Value(0)).current;
  const neonBreath = useRef(new Animated.Value(0)).current;

  const needsPulse =
    !conservePower &&
    (aod.styleId === 'minimal' ||
      aod.styleId === 'classic_serif' ||
      aod.styleId === 'retro_mono' ||
      aod.styleId === 'neon_pulse' ||
      aod.styleId === 'flip_desk' ||
      aod.styleId === 'astral_dot' ||
      aod.styleId === 'ultra_thin');

  useEffect(() => {
    if (!needsPulse) {
      colonAnim.stopAnimation();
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
    if ((aod.styleId !== 'astral_dot' && aod.styleId !== 'radar_sweep') || conservePower) {
      orbitOuter.stopAnimation();
      orbitInner.stopAnimation();
      return;
    }
    orbitOuter.setValue(0);
    orbitInner.setValue(0);
    const l1 = Animated.loop(
      Animated.timing(orbitOuter, {
        toValue: 1,
        duration: aod.styleId === 'radar_sweep' ? 8000 : 34000,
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
  }, [aod.styleId, conservePower, orbitOuter, orbitInner]);

  useEffect(() => {
    if (aod.styleId !== 'neon_pulse' || conservePower) {
      neonBreath.stopAnimation();
      neonBreath.setValue(0);
      return;
    }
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
  }, [aod.styleId, conservePower, neonBreath]);

  const fontStyle = useMemo(() => resolveAodFontStyle(aod.fontId), [aod.fontId]);
  const showSec = !showingTimer && aod.showSeconds;
  const heroTime = showingTimer ? timerFormatted : showSec ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  const [splitA, splitB] = showingTimer ? timerFormatted.split(':') : [hh, mm];
  const hoursNum = Number(hh) || 0;
  const minutesNum = Number(mm) || 0;
  const secondsNum = Number(ss) || 0;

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

  // ==================== 15 SUPPORTER PRO STYLES ====================

  if (aod.styleId === 'flip_desk') {
    const count = showSec ? 6 : 4;
    const maxTileW = Math.floor((maxWidth - (showSec ? 54 : 34)) / count);
    const maxTileH = Math.floor(maxHeight * 0.72);
    const tileW = Math.max(
      38,
      Math.min(isLandscape ? 70 : 62, maxTileW, Math.floor(maxTileH * 0.68))
    );
    const tileH = Math.round(tileW * 1.44);
    const digitFont = Math.round(tileW * 0.84);

    return (
      <View style={styles.flipContainer}>
        <View style={styles.flipGroup}>
          <FlipDigitTile char={splitA[0] ?? '0'} color={clockColor} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
          <FlipDigitTile char={splitA[1] ?? '0'} color={clockColor} fontStyle={fontStyle} tileW={tileW} tileH={tileH} fontSize={digitFont} />
        </View>
        <Animated.View style={{ opacity: colonAnim }}>
          <AppText
            variant="display"
            color={primaryAccent}
            style={[fontStyle, { fontSize: Math.round(digitFont * 0.8), letterSpacing: 0 }]}
          >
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
              <AppText variant="h2" color="#52525b">:</AppText>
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

  if (aod.styleId === 'seven_seg') {
    return (
      <SevenSegmentClock
        text={heroTime}
        accent={primaryAccent}
        clockColor={clockColor}
        maxWidth={maxWidth}
        maxHeight={maxHeight}
      />
    );
  }

  if (aod.styleId === 'halo_ring') {
    return (
      <EclipseHaloClock
        heroTime={heroTime}
        minutesNum={minutesNum}
        secondsNum={secondsNum}
        trackSeconds={showSec || !conservePower}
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

  if (aod.styleId === 'analog_minimal') {
    return (
      <BauhausAnalogClock
        hoursNum={hoursNum}
        minutesNum={minutesNum}
        secondsNum={secondsNum}
        showSeconds={showSec || !conservePower}
        primaryAccent={primaryAccent}
        clockColor={clockColor}
        size={circleSize}
      />
    );
  }

  if (aod.styleId === 'polar_clock') {
    return (
      <PolarRingsClock
        heroTime={heroTime}
        hoursNum={hoursNum}
        minutesNum={minutesNum}
        secondsNum={secondsNum}
        showingTimer={showingTimer}
        timerProgress={timerProgress}
        primaryAccent={primaryAccent}
        clockColor={clockColor}
        fontStyle={fontStyle}
        size={circleSize}
      />
    );
  }

  if (aod.styleId === 'radial_arc') {
    const c = circleSize / 2;
    const r = circleSize / 2 - 10;
    const circ = 2 * Math.PI * r;
    const pct = showingTimer
      ? timerProgress
      : showSec || !conservePower
        ? Math.max(0.02, secondsNum / 60)
        : Math.max(0.03, minutesNum / 60);
    const digitSize = Math.round(showSec ? circleSize * 0.175 : circleSize * 0.25);

    return (
      <View style={[styles.haloStage, { width: circleSize, height: circleSize }]}>
        <Svg width={circleSize} height={circleSize} style={StyleSheet.absoluteFill}>
          <Circle cx={c} cy={c} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={5} fill="none" />
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={primaryAccent}
            strokeWidth={5}
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={circ * (1 - pct)}
            strokeLinecap="round"
            rotation={-90}
            origin={`${c}, ${c}`}
            fill="none"
          />
        </Svg>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.12) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'radar_sweep') {
    const c = circleSize / 2;
    const digitSize = Math.round(showSec ? circleSize * 0.17 : circleSize * 0.23);

    return (
      <View style={[styles.haloStage, { width: circleSize, height: circleSize }]}>
        <Svg width={circleSize} height={circleSize} style={StyleSheet.absoluteFill}>
          <Circle cx={c} cy={c} r={circleSize * 0.46} stroke={primaryAccent} strokeOpacity={0.28} strokeWidth={1} fill="none" />
          <Circle cx={c} cy={c} r={circleSize * 0.34} stroke="#ffffff" strokeOpacity={0.1} strokeDasharray="4 4" strokeWidth={1} fill="none" />
          <Line x1={c} y1={8} x2={c} y2={circleSize - 8} stroke="#ffffff" strokeOpacity={0.07} strokeWidth={1} />
          <Line x1={8} y1={c} x2={circleSize - 8} y2={c} stroke="#ffffff" strokeOpacity={0.07} strokeWidth={1} />
        </Svg>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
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
              {
                left: c - 3.5,
                top: circleSize * 0.04 - 3.5,
                backgroundColor: primaryAccent,
              },
            ]}
          />
        </Animated.View>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.1) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'binary_led') {
    const digits = [
      splitA[0] ?? '0',
      splitA[1] ?? '0',
      splitB[0] ?? '0',
      splitB[1] ?? '0',
    ].map((d) => parseInt(d, 10) || 0);
    const cell = Math.max(16, Math.min(28, Math.floor((maxHeight - 44) / 4.4)));
    const gap = Math.round(cell * 0.45);
    const svgW = 4 * cell + 3 * gap + 12;
    const svgH = 4 * cell + 3 * gap;

    return (
      <View style={styles.minimalWrap}>
        <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
          {digits.map((val, col) =>
            [8, 4, 2, 1].map((bit, row) => {
              const lit = (val & bit) !== 0;
              const cx = col * (cell + gap) + cell / 2 + (col >= 2 ? 12 : 0);
              const cy = row * (cell + gap) + cell / 2;
              return (
                <Circle
                  key={`${col}-${row}`}
                  cx={cx}
                  cy={cy}
                  r={cell * 0.36}
                  fill={lit ? (col >= 2 ? primaryAccent : clockColor) : '#ffffff'}
                  opacity={lit ? 0.96 : 0.09}
                />
              );
            })
          )}
        </Svg>
        <AppText
          variant="caption"
          color="#a1a1aa"
          style={[resolveAodFontStyle('mono'), { fontSize: 13, letterSpacing: 2 }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'aurora_halo') {
    const fSize = Math.round(baseHeroSize * 0.88);
    const boxW = Math.min(maxWidth - 12, Math.round(fSize * (showSec ? 5.6 : 4.1)));
    const boxH = Math.round(fSize * 1.65);
    const auroraGradId = `auroraGrad_${uid}`;

    return (
      <View style={[styles.haloStage, { width: boxW, height: boxH }]}>
        <Svg width={boxW} height={boxH} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={auroraGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={primaryAccent} stopOpacity="0.9" />
              <Stop offset="50%" stopColor="#38bdf8" stopOpacity="0.85" />
              <Stop offset="100%" stopColor="#f472b6" stopOpacity="0.9" />
            </LinearGradient>
          </Defs>
          <Rect
            x={2}
            y={2}
            width={boxW - 4}
            height={boxH - 4}
            rx={26}
            fill="rgba(255,255,255,0.02)"
            stroke={`url(#${auroraGradId})`}
            strokeWidth={2.2}
          />
        </Svg>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'solar_eclipse') {
    const fSize = Math.round(baseHeroSize * 0.9);
    const arcW = Math.min(maxWidth - 24, 180);
    return (
      <View style={styles.minimalWrap}>
        <Svg width={arcW} height={46} viewBox="0 0 180 46">
          <Path
            d="M 16 42 A 78 78 0 0 1 164 42"
            stroke={primaryAccent}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
            opacity={0.9}
          />
          <Path
            d="M 32 42 A 64 64 0 0 1 148 42"
            stroke="#ffffff"
            strokeWidth={1}
            strokeLinecap="round"
            fill="none"
            opacity={0.25}
          />
          <Circle cx={90} cy={12} r={3.5} fill={primaryAccent} />
        </Svg>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.06) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'kinetic_bars') {
    const fSize = Math.round(baseHeroSize * 0.88);
    return (
      <View style={styles.kineticRow}>
        <FlankingEqualizer accent={primaryAccent} isPlaying={isPlaying} conservePower={conservePower} />
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {heroTime}
        </AppText>
        <FlankingEqualizer accent={primaryAccent} isPlaying={isPlaying} conservePower={conservePower} />
      </View>
    );
  }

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
              opacity: conservePower
                ? 0.4
                : colonAnim.interpolate({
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
          style={[fontStyle, { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.12) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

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
        <AcousticHorizonWave accent={primaryAccent} isPlaying={isPlaying} conservePower={conservePower} />
      </View>
    );
  }

  // ==================== 15 FREE DEFAULT STYLES ====================

  if (aod.styleId === 'ultra_thin') {
    const fSize = Math.round(baseHeroSize * 0.92);
    return (
      <View style={styles.inlineRow}>
        <AppText
          variant="display"
          color={clockColor}
          style={[
            fontStyle,
            { fontSize: fSize, lineHeight: Math.round(fSize * 1.08), letterSpacing: 2 },
          ]}
        >
          {splitA}
        </AppText>
        <Animated.View
          style={[
            styles.dotSep,
            {
              backgroundColor: primaryAccent,
              opacity: colonAnim,
              marginBottom: Math.round(fSize * 0.42),
            },
          ]}
        />
        <AppText
          variant="display"
          color={clockColor}
          style={[
            fontStyle,
            { fontSize: fSize, lineHeight: Math.round(fSize * 1.08), letterSpacing: 2 },
          ]}
        >
          {splitB}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'split_card') {
    const fSize = Math.round(baseHeroSize * 0.85);
    return (
      <View style={styles.glassPill}>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'side_rail') {
    const fSize = Math.round(baseHeroSize * 0.92);
    const barPct = showingTimer
      ? timerProgress
      : Math.max(0.08, (showSec || !conservePower ? secondsNum : minutesNum) / 59);
    return (
      <View style={styles.sideRailWrap}>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {heroTime}
        </AppText>
        <View style={[styles.sideRailTrack, { height: Math.round(fSize * 0.85) }]}>
          <View
            style={[
              styles.sideRailFill,
              { height: `${Math.round(barPct * 100)}%`, backgroundColor: primaryAccent },
            ]}
          />
        </View>
      </View>
    );
  }

  if (aod.styleId === 'corner_bracket') {
    const fSize = Math.round(baseHeroSize * 0.84);
    return (
      <View style={styles.bracketBox}>
        <View style={[styles.cornerTL, { borderColor: primaryAccent }]} />
        <View style={[styles.cornerTR, { borderColor: primaryAccent }]} />
        <View style={[styles.cornerBL, { borderColor: primaryAccent }]} />
        <View style={[styles.cornerBR, { borderColor: primaryAccent }]} />
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'underline_glow') {
    const fSize = Math.round(baseHeroSize * 0.96);
    return (
      <View style={styles.minimalWrap}>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.06) }]}
        >
          {heroTime}
        </AppText>
        <View style={[styles.taperBar, { backgroundColor: primaryAccent }]} />
      </View>
    );
  }

  if (aod.styleId === 'outlined_num') {
    const fSize = Math.round(baseHeroSize * 1.02);
    const svgW = Math.min(maxWidth, Math.round(fSize * (showSec ? 5.2 : 3.5)));
    const svgH = Math.round(fSize * 1.25);
    return (
      <Svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
        <SvgText
          x={svgW / 2}
          y={svgH * 0.78}
          textAnchor="middle"
          fontSize={fSize}
          fontFamily={fontStyle.fontFamily}
          fontWeight="700"
          fill="none"
          stroke={clockColor}
          strokeWidth={1.8}
        >
          {heroTime}
        </SvgText>
      </Svg>
    );
  }

  if (aod.styleId === 'diagonal_split') {
    const fSize = Math.round(baseHeroSize * 0.94);
    return (
      <View style={styles.inlineRow}>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {splitA}
        </AppText>
        <AppText
          variant="display"
          color={primaryAccent}
          style={[
            fontStyle,
            {
              fontSize: Math.round(fSize * 0.85),
              lineHeight: Math.round(fSize * 1.08),
              marginHorizontal: 6,
              opacity: 0.85,
            },
          ]}
        >
          /
        </AppText>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.08) }]}
        >
          {splitB}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'vertical_stack') {
    const stSize = Math.max(
      50,
      Math.min(isLandscape ? 78 : 92, Math.floor((maxHeight - 24) / 2))
    );
    return (
      <View style={styles.stackedWrap}>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: stSize, lineHeight: Math.round(stSize * 0.96) }]}
        >
          {splitA}
        </AppText>
        <View style={[styles.pillarPill, { backgroundColor: primaryAccent }]} />
        <AppText
          variant="display"
          color={clockColor}
          style={[
            fontStyle,
            { fontSize: stSize, lineHeight: Math.round(stSize * 0.96), opacity: 0.78 },
          ]}
        >
          {splitB}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'swiss_grid') {
    const fSize = Math.round(baseHeroSize * 0.88);
    return (
      <View style={styles.swissWrap}>
        <View style={styles.swissTopRule} />
        <View style={styles.swissInner}>
          <AppText
            variant="display"
            color={clockColor}
            style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.05) }]}
          >
            {splitA}
          </AppText>
          <View style={[styles.swissVRule, { backgroundColor: primaryAccent }]} />
          <AppText
            variant="display"
            color={clockColor}
            style={[fontStyle, { fontSize: fSize, lineHeight: Math.round(fSize * 1.05) }]}
          >
            {splitB}
          </AppText>
        </View>
        <View style={styles.swissTopRule} />
      </View>
    );
  }

  if (aod.styleId === 'zen_circle') {
    const c = circleSize / 2;
    const digitSize = Math.round(showSec ? circleSize * 0.175 : circleSize * 0.25);
    return (
      <View style={[styles.haloStage, { width: circleSize, height: circleSize }]}>
        <Svg width={circleSize} height={circleSize} style={StyleSheet.absoluteFill}>
          <Circle
            cx={c}
            cy={c}
            r={circleSize / 2 - 4}
            stroke={primaryAccent}
            strokeOpacity={0.55}
            strokeWidth={1.25}
            fill="none"
          />
        </Svg>
        <AppText
          variant="display"
          color={clockColor}
          style={[fontStyle, { fontSize: digitSize, lineHeight: Math.round(digitSize * 1.12) }]}
        >
          {heroTime}
        </AppText>
      </View>
    );
  }

  if (aod.styleId === 'roman_classic') {
    const fSize = Math.round(baseHeroSize * 0.76);
    const romanA = showingTimer ? splitA : toRoman(splitA);
    return (
      <View style={styles.inlineRow}>
        <AppText
          variant="display"
          color={primaryAccent}
          style={[
            resolveAodFontStyle('serif'),
            { fontSize: fSize, lineHeight: Math.round(fSize * 1.1) },
          ]}
        >
          {romanA}
        </AppText>
        <AppText
          variant="display"
          color="#71717a"
          style={[
            resolveAodFontStyle('serif'),
            { fontSize: fSize, lineHeight: Math.round(fSize * 1.1), marginHorizontal: 6 },
          ]}
        >
          ·
        </AppText>
        <AppText
          variant="display"
          color={clockColor}
          style={[
            resolveAodFontStyle('serif'),
            { fontSize: fSize, lineHeight: Math.round(fSize * 1.1) },
          ]}
        >
          {splitB}
        </AppText>
      </View>
    );
  }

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

  // Pure Minimal & Editorial Serif
  const showLiveSecBar = aod.styleId === 'minimal' && !showingTimer && (showSec || !conservePower);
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

      {aod.styleId === 'minimal' && !showingTimer && (
        showLiveSecBar ? (
          <View style={styles.secTrack}>
            <View
              style={[
                styles.secFill,
                { width: `${(secondsNum / 59) * 100}%`, backgroundColor: primaryAccent },
              ]}
            />
          </View>
        ) : (
          <View style={[styles.secStaticHairline, { backgroundColor: primaryAccent }]} />
        )
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  inlineRow: { flexDirection: 'row', alignItems: 'flex-end' },
  meridiem: { marginLeft: 6, marginBottom: 12, letterSpacing: 1 },
  minimalWrap: { alignItems: 'center', gap: 10 },
  secTrack: { width: 96, height: 2, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.09)', overflow: 'hidden' },
  secFill: { height: '100%', borderRadius: 99 },
  secStaticHairline: { width: 44, height: 1.5, borderRadius: 99, opacity: 0.45 },
  dotSep: { width: 8, height: 8, borderRadius: 4, marginHorizontal: 10 },
  glassPill: {
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  sideRailWrap: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  sideRailTrack: { width: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'flex-end', overflow: 'hidden' },
  sideRailFill: { width: '100%', borderRadius: 99 },
  bracketBox: { paddingHorizontal: 24, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  cornerTL: { position: 'absolute', top: 0, left: 0, width: 16, height: 16, borderTopWidth: 2, borderLeftWidth: 2 },
  cornerTR: { position: 'absolute', top: 0, right: 0, width: 16, height: 16, borderTopWidth: 2, borderRightWidth: 2 },
  cornerBL: { position: 'absolute', bottom: 0, left: 0, width: 16, height: 16, borderBottomWidth: 2, borderLeftWidth: 2 },
  cornerBR: { position: 'absolute', bottom: 0, right: 0, width: 16, height: 16, borderBottomWidth: 2, borderRightWidth: 2 },
  taperBar: { width: 120, height: 3, borderRadius: 99, opacity: 0.8 },
  pillarPill: { width: 28, height: 3, borderRadius: 99, marginVertical: 4 },
  swissWrap: { alignItems: 'center', gap: 8 },
  swissTopRule: { width: 160, height: 1, backgroundColor: 'rgba(255,255,255,0.16)' },
  swissInner: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  swissVRule: { width: 2, height: 48, borderRadius: 1, opacity: 0.85 },
  stackedOuter: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stackedRail: { width: 3, borderRadius: 99, opacity: 0.78 },
  stackedWrap: { alignItems: 'center' },
  terminalWrap: { alignItems: 'center' },
  terminalCursor: { width: 6, borderRadius: 2, marginLeft: 7, marginBottom: 10 },
  flipContainer: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  flipGroup: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  flipTile: { backgroundColor: '#0E0E11', borderWidth: 1, borderColor: 'rgba(255,255,255,0.11)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flipTopHalf: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%', backgroundColor: 'rgba(255,255,255,0.03)' },
  flipBottomHalf: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '50%', backgroundColor: 'rgba(0,0,0,0.22)' },
  flipHinge: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: '#000000', zIndex: 4 },
  matrixWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  haloStage: { alignItems: 'center', justifyContent: 'center' },
  orbitCircle: { position: 'absolute', borderWidth: 1 },
  satOrb: { position: 'absolute', width: 7, height: 7, borderRadius: 3.5 },
  satSmall: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
  neonFrame: { borderRadius: 26, borderWidth: 1.25, backgroundColor: 'rgba(0,0,0,0.35)', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 4 },
  horizonWrap: { alignItems: 'center', gap: 12 },
  waveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 20 },
  waveBar: { width: 3, height: 18, borderRadius: 99 },
  kineticRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flankRow: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40 },
  flankBar: { width: 3, height: 38, borderRadius: 99 },
});