import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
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
import type { AodStyleId } from '../constants/mixerData';
import { DOT_MATRIX_FONT, resolveAodFontStyle } from './AodClockFace';
import { AppText } from './AppText';

export const StyleMiniSpecimen = React.memo(function StyleMiniSpecimen({
  styleId,
  accent,
  active,
  compact = false,
}: {
  styleId: AodStyleId;
  accent: string;
  active: boolean;
  compact?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const digitColor = active ? '#ffffff' : '#d4d4d8';
  const ringSz = compact ? 38 : 42;
  const fLg = compact ? 18 : 20;

  switch (styleId) {
    case 'minimal':
      return (
        <View style={styles.center}>
          <AppText
            variant="h2"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: fLg, letterSpacing: -1 }]}
          >
            09:41
          </AppText>
          <View style={styles.hairTrack}>
            <View style={[styles.hairFill, { backgroundColor: accent }]} />
          </View>
        </View>
      );

    case 'stacked':
      return (
        <View style={styles.row}>
          <View style={[styles.rail, { backgroundColor: accent, height: compact ? 24 : 28 }]} />
          <View style={{ alignItems: 'center' }}>
            <AppText
              variant="body"
              color={digitColor}
              style={[
                resolveAodFontStyle('condensed'),
                { fontSize: 14, lineHeight: 14, letterSpacing: -0.5 },
              ]}
            >
              09
            </AppText>
            <AppText
              variant="body"
              color={accent}
              style={[
                resolveAodFontStyle('condensed'),
                { fontSize: 14, lineHeight: 14, letterSpacing: -0.5 },
              ]}
            >
              41
            </AppText>
          </View>
        </View>
      );

    case 'retro_mono':
      return (
        <View style={styles.row}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[
              resolveAodFontStyle('mono'),
              { fontSize: compact ? 16 : 18, letterSpacing: -0.5 },
            ]}
          >
            09:41
          </AppText>
          <View style={[styles.cursor, { backgroundColor: accent }]} />
        </View>
      );

    case 'classic_serif':
      return (
        <View style={styles.center}>
          <AppText
            variant="h2"
            color={digitColor}
            style={[resolveAodFontStyle('serif'), { fontSize: fLg, letterSpacing: -0.4 }]}
          >
            09
            <AppText variant="h2" color={accent} style={resolveAodFontStyle('serif')}>
              :
            </AppText>
            41
          </AppText>
          <View style={styles.serifRule} />
        </View>
      );

    case 'ultra_thin':
      return (
        <View style={styles.row}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 17, letterSpacing: 1.5 }]}
          >
            09
          </AppText>
          <View style={[styles.dot, { backgroundColor: accent }]} />
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 17, letterSpacing: 1.5 }]}
          >
            41
          </AppText>
        </View>
      );

    case 'split_card':
      return (
        <View style={styles.pill}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 16, letterSpacing: -0.6 }]}
          >
            09:41
          </AppText>
        </View>
      );

    case 'side_rail':
      return (
        <View style={styles.row}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('condensed'), { fontSize: 18, letterSpacing: -0.8 }]}
          >
            09:41
          </AppText>
          <View style={styles.vTrack}>
            <View style={[styles.vFill, { backgroundColor: accent }]} />
          </View>
        </View>
      );

    case 'corner_bracket':
      return (
        <View style={styles.bracket}>
          <View style={[styles.cTL, { borderColor: accent }]} />
          <View style={[styles.cTR, { borderColor: accent }]} />
          <View style={[styles.cBL, { borderColor: accent }]} />
          <View style={[styles.cBR, { borderColor: accent }]} />
          <AppText
            variant="body"
            color={digitColor}
            style={[resolveAodFontStyle('mono'), { fontSize: 15, letterSpacing: -0.4 }]}
          >
            09:41
          </AppText>
        </View>
      );

    case 'underline_glow':
      return (
        <View style={styles.center}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 18, letterSpacing: -0.8 }]}
          >
            09:41
          </AppText>
          <View style={{ width: 42, height: 2.5, borderRadius: 99, backgroundColor: accent }} />
        </View>
      );

    case 'outlined_num':
      return (
        <Svg width={74} height={28} viewBox="0 0 74 28">
          <SvgText
            x={37}
            y={22}
            textAnchor="middle"
            fontSize={22}
            fontWeight="700"
            fill="none"
            stroke={digitColor}
            strokeWidth={1.1}
          >
            09:41
          </SvgText>
        </Svg>
      );

    case 'diagonal_split':
      return (
        <View style={styles.row}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 18, letterSpacing: -0.6 }]}
          >
            09
          </AppText>
          <AppText variant="h3" color={accent} style={{ fontSize: 17 }}>
            /
          </AppText>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 18, letterSpacing: -0.6 }]}
          >
            41
          </AppText>
        </View>
      );

    case 'vertical_stack':
      return (
        <View style={styles.center}>
          <AppText
            variant="body"
            color={digitColor}
            style={[resolveAodFontStyle('condensed'), { fontSize: 14, lineHeight: 14 }]}
          >
            09
          </AppText>
          <View style={{ width: 14, height: 2, borderRadius: 99, backgroundColor: accent }} />
          <AppText
            variant="body"
            color={digitColor}
            style={[
              resolveAodFontStyle('condensed'),
              { fontSize: 14, lineHeight: 14, opacity: 0.72 },
            ]}
          >
            41
          </AppText>
        </View>
      );

    case 'swiss_grid':
      return (
        <View style={styles.center}>
          <View style={styles.swissRule} />
          <View style={styles.row}>
            <AppText
              variant="body"
              color={digitColor}
              style={[resolveAodFontStyle('sans'), { fontSize: 15 }]}
            >
              09
            </AppText>
            <View style={{ width: 1.5, height: 14, backgroundColor: accent }} />
            <AppText
              variant="body"
              color={digitColor}
              style={[resolveAodFontStyle('sans'), { fontSize: 15 }]}
            >
              41
            </AppText>
          </View>
          <View style={styles.swissRule} />
        </View>
      );

    case 'zen_circle':
      return (
        <View style={[styles.ringBox, { width: ringSz, height: ringSz }]}>
          <Svg width={ringSz} height={ringSz} style={StyleSheet.absoluteFill}>
            <Circle
              cx={ringSz / 2}
              cy={ringSz / 2}
              r={ringSz / 2 - 2}
              stroke={accent}
              strokeOpacity={0.7}
              strokeWidth={1.1}
              fill="none"
            />
          </Svg>
          <AppText
            variant="caption"
            color={digitColor}
            style={[resolveAodFontStyle('serif'), { fontSize: 9.5 }]}
          >
            09:41
          </AppText>
        </View>
      );

    case 'roman_classic':
      return (
        <AppText
          variant="body"
          color={digitColor}
          style={[resolveAodFontStyle('serif'), { fontSize: 17 }]}
        >
          <AppText variant="body" color={accent} style={resolveAodFontStyle('serif')}>
            IX
          </AppText>{' '}
          · 41
        </AppText>
      );

    // ==================== 15 SUPPORTER PRO SPECIMENS ====================

    case 'neon_pulse':
      return (
        <View style={[styles.neonPill, { borderColor: `${accent}AA` }]}>
          <AppText
            variant="h3"
            color={accent}
            style={[
              resolveAodFontStyle('sans'),
              { fontSize: 16, letterSpacing: -0.6, textShadowColor: accent, textShadowRadius: 8 },
            ]}
          >
            09:41
          </AppText>
        </View>
      );

    case 'cyber_matrix': {
      const pitch = compact ? 2.6 : 2.9;
      const dots: { key: string; cx: number; cy: number; fill: string; op: number }[] = [];
      let x = 0;
      '09:41'.split('').forEach((ch, ci) => {
        const g = DOT_MATRIX_FONT[ch] ?? DOT_MATRIX_FONT['0'];
        for (let r = 0; r < g.length; r++) {
          for (let c = 0; c < g[r].length; c++) {
            const lit = g[r][c] === '1';
            dots.push({
              key: `${ci}-${r}-${c}`,
              cx: (x + c + 0.5) * pitch,
              cy: (r + 0.5) * pitch,
              fill: lit ? (ch === ':' ? accent : digitColor) : '#ffffff',
              op: lit ? 1 : 0.08,
            });
          }
        }
        x += g[0].length + 1.4;
      });
      const w = Math.ceil((x - 1.4) * pitch);
      const h = Math.ceil(7 * pitch);
      return (
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          {dots.map((d) => (
            <Circle key={d.key} cx={d.cx} cy={d.cy} r={pitch * 0.36} fill={d.fill} opacity={d.op} />
          ))}
        </Svg>
      );
    }

    case 'horizon_split':
      return (
        <View style={styles.center}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('condensed'), { fontSize: 17, letterSpacing: -0.7 }]}
          >
            09:41
          </AppText>
          <View style={styles.waveRow}>
            {[4, 9, 6, 12, 8, 11, 5, 8, 4].map((h, i) => (
              <View key={i} style={[styles.waveBar, { height: h, backgroundColor: accent }]} />
            ))}
          </View>
        </View>
      );

    case 'halo_ring': {
      const c = ringSz / 2;
      const rOut = ringSz / 2 - 2;
      return (
        <View style={[styles.ringBox, { width: ringSz, height: ringSz }]}>
          <Svg width={ringSz} height={ringSz} style={StyleSheet.absoluteFill}>
            {Array.from({ length: 12 }, (_, i) => {
              const rad = ((i * 30 - 90) * Math.PI) / 180;
              return (
                <Line
                  key={i}
                  x1={c + (rOut - 3.2) * Math.cos(rad)}
                  y1={c + (rOut - 3.2) * Math.sin(rad)}
                  x2={c + rOut * Math.cos(rad)}
                  y2={c + rOut * Math.sin(rad)}
                  stroke={i === 2 ? accent : '#ffffff'}
                  strokeWidth={i === 2 ? 2 : 1.1}
                  strokeOpacity={i === 2 ? 1 : 0.35}
                />
              );
            })}
            <Circle
              cx={c + rOut * Math.cos((-30 * Math.PI) / 180)}
              cy={c + rOut * Math.sin((-30 * Math.PI) / 180)}
              r={2}
              fill={accent}
            />
          </Svg>
          <AppText
            variant="caption"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 9.5 }]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    case 'flip_desk':
      return (
        <View style={styles.row}>
          <View style={styles.flipTile}>
            <View style={styles.flipLine} />
            <AppText
              variant="caption"
              color={digitColor}
              style={[resolveAodFontStyle('condensed'), { fontSize: 12, letterSpacing: 0 }]}
            >
              09
            </AppText>
          </View>
          <AppText variant="caption" color={accent}>
            :
          </AppText>
          <View style={styles.flipTile}>
            <View style={styles.flipLine} />
            <AppText
              variant="caption"
              color={digitColor}
              style={[resolveAodFontStyle('condensed'), { fontSize: 12, letterSpacing: 0 }]}
            >
              41
            </AppText>
          </View>
        </View>
      );

    case 'astral_dot': {
      const c = ringSz / 2;
      const rOut = ringSz / 2 - 2;
      return (
        <View style={[styles.ringBox, { width: ringSz, height: ringSz }]}>
          <Svg width={ringSz} height={ringSz} style={StyleSheet.absoluteFill}>
            <Circle
              cx={c}
              cy={c}
              r={rOut}
              stroke={accent}
              strokeWidth={1}
              strokeDasharray="3 3"
              strokeOpacity={0.6}
              fill="none"
            />
            <Circle
              cx={c}
              cy={c}
              r={rOut * 0.72}
              stroke="#ffffff"
              strokeWidth={0.8}
              strokeOpacity={0.2}
              fill="none"
            />
            <Circle cx={c + rOut * 0.7} cy={c - rOut * 0.7} r={2.2} fill={accent} />
          </Svg>
          <AppText
            variant="caption"
            color={digitColor}
            style={[resolveAodFontStyle('serif'), { fontSize: 9.5 }]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    case 'analog_minimal': {
      const c = ringSz / 2;
      const r = ringSz / 2 - 3;
      return (
        <Svg width={ringSz} height={ringSz}>
          <Circle cx={c} cy={c} r={r} stroke="rgba(255,255,255,0.28)" strokeWidth={1.2} fill="none" />
          <Line x1={c} y1={c} x2={c - 5} y2={c - 7} stroke={digitColor} strokeWidth={2.2} strokeLinecap="round" />
          <Line x1={c} y1={c} x2={c + 6} y2={c - 10} stroke={digitColor} strokeWidth={1.5} strokeLinecap="round" />
          <Line x1={c} y1={c} x2={c + 4} y2={c + 10} stroke={accent} strokeWidth={1} strokeLinecap="round" />
          <Circle cx={c} cy={c} r={2} fill={accent} />
        </Svg>
      );
    }

    case 'seven_seg':
      return (
        <View style={styles.row}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('mono'), { fontSize: 17, letterSpacing: 1.5 }]}
          >
            09
          </AppText>
          <AppText variant="h3" color={accent} style={{ fontSize: 16 }}>
            :
          </AppText>
          <AppText
            variant="h3"
            color={digitColor}
            style={[resolveAodFontStyle('mono'), { fontSize: 17, letterSpacing: 1.5 }]}
          >
            41
          </AppText>
        </View>
      );

    case 'radial_arc': {
      const c = ringSz / 2;
      const r = ringSz / 2 - 3;
      const circ = 2 * Math.PI * r;
      return (
        <View style={[styles.ringBox, { width: ringSz, height: ringSz }]}>
          <Svg width={ringSz} height={ringSz} style={StyleSheet.absoluteFill}>
            <Circle cx={c} cy={c} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={2.5} fill="none" />
            <Circle
              cx={c}
              cy={c}
              r={r}
              stroke={accent}
              strokeWidth={2.5}
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={circ * 0.32}
              strokeLinecap="round"
              rotation={-90}
              origin={`${c}, ${c}`}
              fill="none"
            />
          </Svg>
          <AppText
            variant="caption"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 9.5 }]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    case 'radar_sweep': {
      const c = ringSz / 2;
      return (
        <View style={[styles.ringBox, { width: ringSz, height: ringSz }]}>
          <Svg width={ringSz} height={ringSz} style={StyleSheet.absoluteFill}>
            <Circle cx={c} cy={c} r={ringSz * 0.45} stroke={accent} strokeOpacity={0.45} strokeWidth={1} fill="none" />
            <Circle cx={c} cy={c} r={ringSz * 0.28} stroke="#ffffff" strokeOpacity={0.18} strokeDasharray="2 2" strokeWidth={1} fill="none" />
            <Line x1={c} y1={2} x2={c} y2={ringSz - 2} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={0.8} />
            <Line x1={2} y1={c} x2={ringSz - 2} y2={c} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={0.8} />
            <Circle cx={c + 12} cy={c - 12} r={2.2} fill={accent} />
          </Svg>
          <AppText
            variant="caption"
            color={digitColor}
            style={[resolveAodFontStyle('mono'), { fontSize: 8.5 }]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    case 'binary_led':
      return (
        <Svg width={44} height={32} viewBox="0 0 44 32">
          {[0, 9, 4, 1].map((v, col) =>
            [8, 4, 2, 1].map((b, row) => {
              const lit = (v & b) !== 0;
              return (
                <Circle
                  key={`${col}-${row}`}
                  cx={col * 10 + 5 + (col >= 2 ? 4 : 0)}
                  cy={row * 8 + 4}
                  r={2.4}
                  fill={lit ? (col >= 2 ? accent : digitColor) : '#ffffff'}
                  opacity={lit ? 1 : 0.12}
                />
              );
            })
          )}
        </Svg>
      );

    case 'aurora_halo': {
      const gradId = `miniAur_${uid}`;
      return (
        <View style={[styles.ringBox, { width: 72, height: 32 }]}>
          <Svg width={72} height={32} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={accent} />
                <Stop offset="50%" stopColor="#38bdf8" />
                <Stop offset="100%" stopColor="#f472b6" />
              </LinearGradient>
            </Defs>
            <Rect
              x={1}
              y={1}
              width={70}
              height={30}
              rx={10}
              stroke={`url(#${gradId})`}
              strokeWidth={1.5}
              fill="none"
            />
          </Svg>
          <AppText
            variant="body"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 14 }]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    case 'solar_eclipse':
      return (
        <View style={styles.center}>
          <Svg width={52} height={14} viewBox="0 0 52 14">
            <Path
              d="M 4 13 A 24 24 0 0 1 48 13"
              stroke={accent}
              strokeWidth={1.8}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
          <AppText
            variant="body"
            color={digitColor}
            style={[resolveAodFontStyle('serif'), { fontSize: 15 }]}
          >
            09:41
          </AppText>
        </View>
      );

    case 'kinetic_bars':
      return (
        <View style={styles.row}>
          <View style={styles.flankMini}>
            {[6, 13, 9].map((h, i) => (
              <View key={i} style={[styles.waveBar, { height: h, backgroundColor: accent }]} />
            ))}
          </View>
          <AppText
            variant="body"
            color={digitColor}
            style={[resolveAodFontStyle('condensed'), { fontSize: 16 }]}
          >
            09:41
          </AppText>
          <View style={styles.flankMini}>
            {[9, 13, 6].map((h, i) => (
              <View key={i} style={[styles.waveBar, { height: h, backgroundColor: accent }]} />
            ))}
          </View>
        </View>
      );

    case 'polar_clock': {
      const c = ringSz / 2;
      const rs = [ringSz * 0.44, ringSz * 0.34, ringSz * 0.24];
      const cols = [accent, '#38bdf8', '#ffffff'];
      return (
        <Svg width={ringSz} height={ringSz}>
          {rs.map((r, i) => {
            const circ = 2 * Math.PI * r;
            return (
              <Circle
                key={i}
                cx={c}
                cy={c}
                r={r}
                stroke={cols[i]}
                strokeOpacity={i === 2 ? 0.6 : 0.9}
                strokeWidth={2}
                strokeDasharray={`${circ} ${circ}`}
                strokeDashoffset={circ * (0.25 + i * 0.14)}
                strokeLinecap="round"
                rotation={-90}
                origin={`${c}, ${c}`}
                fill="none"
              />
            );
          })}
        </Svg>
      );
    }

    default:
      return null;
  }
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ringBox: { alignItems: 'center', justifyContent: 'center' },
  hairTrack: { width: 32, height: 2, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  hairFill: { width: '65%', height: '100%' },
  rail: { width: 2.5, borderRadius: 99 },
  cursor: { width: 3.5, height: 14, borderRadius: 1 },
  serifRule: { width: 26, height: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  dot: { width: 4, height: 4, borderRadius: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  vTrack: { width: 3, height: 18, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'flex-end', overflow: 'hidden' },
  vFill: { width: '100%', height: '65%' },
  bracket: { paddingHorizontal: 9, paddingVertical: 4 },
  cTL: { position: 'absolute', top: 0, left: 0, width: 6, height: 6, borderTopWidth: 1.5, borderLeftWidth: 1.5 },
  cTR: { position: 'absolute', top: 0, right: 0, width: 6, height: 6, borderTopWidth: 1.5, borderRightWidth: 1.5 },
  cBL: { position: 'absolute', bottom: 0, left: 0, width: 6, height: 6, borderBottomWidth: 1.5, borderLeftWidth: 1.5 },
  cBR: { position: 'absolute', bottom: 0, right: 0, width: 6, height: 6, borderBottomWidth: 1.5, borderRightWidth: 1.5 },
  swissRule: { width: 48, height: 1, backgroundColor: 'rgba(255,255,255,0.18)' },
  neonPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 9, borderWidth: 1 },
  waveRow: { flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 13 },
  flankMini: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 14 },
  waveBar: { width: 2, borderRadius: 99 },
  flipTile: { width: 24, height: 28, borderRadius: 5, backgroundColor: '#141418', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flipLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#000', zIndex: 3 },
});