import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';
import { Check, Crown, Lock, RotateCw, X } from 'lucide-react-native';
import {
  AOD_FONT_OPTIONS,
  AOD_STYLES,
  DEFAULT_AOD_CONFIG,
  type AodConfig,
  type AodStyleId,
  type AodStylePreset,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { DOT_MATRIX_FONT, resolveAodFontStyle } from './AodClockFace';
import { AppText } from './AppText';
import { haptics } from '../utils/haptics';

interface AodCustomizerModalProps {
  visible: boolean;
  onClose: () => void;
  onRequestUnlock: () => void;
  /** Render as an in-place sheet/drawer inside ZenFocusModal (avoids nested <Modal> jank) */
  asOverlay?: boolean;
  /** Switches between Portrait bottom sheet and Landscape right-hand docked drawer */
  isLandscape?: boolean;
  onToggleLandscape?: () => void;
  /** Exact measured stage dimensions from ZenFocusModal */
  viewportWidth?: number;
  viewportHeight?: number;
}

const USE_NATIVE = Platform.OS !== 'web';

const DIM_LEVELS = [
  { label: 'Soft', value: 0.44 },
  { label: 'Balanced', value: 0.64 },
  { label: 'Bright', value: 0.86 },
];

/** Authentic miniature visual specimen rendered directly inside each style card */
const StyleMiniSpecimen = React.memo(function StyleMiniSpecimen({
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
  const digitColor = active ? '#ffffff' : '#d4d4d8';
  const ringSz = compact ? 38 : 42;

  switch (styleId) {
    case 'minimal':
      return (
        <View style={styles.specCenter}>
          <AppText
            variant="h2"
            color={digitColor}
            style={[
              resolveAodFontStyle('sans'),
              { fontSize: compact ? 19 : 21, letterSpacing: -1 },
            ]}
          >
            09:41
          </AppText>
          <View style={styles.specHairlineTrack}>
            <View style={[styles.specHairlineFill, { backgroundColor: accent }]} />
          </View>
        </View>
      );

    case 'stacked':
      return (
        <View style={styles.specStackedRow}>
          <View
            style={[styles.specRail, { backgroundColor: accent, height: compact ? 24 : 28 }]}
          />
          <View style={{ alignItems: 'center' }}>
            <AppText
              variant="body"
              color={digitColor}
              style={[
                resolveAodFontStyle('condensed'),
                {
                  fontSize: compact ? 14 : 16,
                  lineHeight: compact ? 14 : 16,
                  letterSpacing: -0.6,
                },
              ]}
            >
              09
            </AppText>
            <AppText
              variant="body"
              color={accent}
              style={[
                resolveAodFontStyle('condensed'),
                {
                  fontSize: compact ? 14 : 16,
                  lineHeight: compact ? 14 : 16,
                  letterSpacing: -0.6,
                },
              ]}
            >
              41
            </AppText>
          </View>
        </View>
      );

    case 'retro_mono':
      return (
        <View style={styles.specInline}>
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
          <View
            style={[
              styles.specCursor,
              { backgroundColor: accent, height: compact ? 13 : 15 },
            ]}
          />
        </View>
      );

    case 'classic_serif':
      return (
        <View style={styles.specCenter}>
          <AppText
            variant="h2"
            color={digitColor}
            style={[
              resolveAodFontStyle('serif'),
              { fontSize: compact ? 19 : 21, letterSpacing: -0.4 },
            ]}
          >
            09
            <AppText variant="h2" color={accent} style={resolveAodFontStyle('serif')}>
              :
            </AppText>
            41
          </AppText>
          <View style={styles.specSerifRule} />
        </View>
      );

    case 'neon_pulse':
      return (
        <View style={[styles.specNeonPill, { borderColor: `${accent}AA` }]}>
          <AppText
            variant="h3"
            color={accent}
            style={[
              resolveAodFontStyle('sans'),
              {
                fontSize: compact ? 16 : 17,
                letterSpacing: -0.8,
                textShadowColor: accent,
                textShadowRadius: 8,
              },
            ]}
          >
            09:41
          </AppText>
        </View>
      );

    case 'cyber_matrix': {
      const sample = '09:41';
      const pitch = compact ? 2.7 : 3.0;
      const dots: { key: string; cx: number; cy: number; fill: string; op: number }[] = [];
      let x = 0;
      sample.split('').forEach((ch, ci) => {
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
            <Circle
              key={d.key}
              cx={d.cx}
              cy={d.cy}
              r={pitch * 0.36}
              fill={d.fill}
              opacity={d.op}
            />
          ))}
        </Svg>
      );
    }

    case 'horizon_split':
      return (
        <View style={styles.specCenter}>
          <AppText
            variant="h3"
            color={digitColor}
            style={[
              resolveAodFontStyle('condensed'),
              { fontSize: compact ? 17 : 18, letterSpacing: -0.8 },
            ]}
          >
            09:41
          </AppText>
          <View style={styles.specWaveRow}>
            {[4, 9, 6, 12, 8, 11, 5, 8, 4].map((h, i) => (
              <View key={i} style={[styles.specWaveBar, { height: h, backgroundColor: accent }]} />
            ))}
          </View>
        </View>
      );

    case 'halo_ring': {
      const c = ringSz / 2;
      const rOut = ringSz / 2 - 2;
      return (
        <View
          style={{ width: ringSz, height: ringSz, alignItems: 'center', justifyContent: 'center' }}
        >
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
            style={[
              resolveAodFontStyle('sans'),
              { fontSize: compact ? 9 : 10, letterSpacing: -0.3 },
            ]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    case 'flip_desk':
      return (
        <View style={styles.specFlipRow}>
          <View style={[styles.specFlipTile, compact && styles.specFlipTileCompact]}>
            <View style={styles.specFlipLine} />
            <AppText
              variant="caption"
              color={digitColor}
              style={[
                resolveAodFontStyle('condensed'),
                { fontSize: compact ? 12 : 13, letterSpacing: 0 },
              ]}
            >
              09
            </AppText>
          </View>
          <AppText variant="caption" color={accent} style={{ fontSize: 12 }}>
            :
          </AppText>
          <View style={[styles.specFlipTile, compact && styles.specFlipTileCompact]}>
            <View style={styles.specFlipLine} />
            <AppText
              variant="caption"
              color={digitColor}
              style={[
                resolveAodFontStyle('condensed'),
                { fontSize: compact ? 12 : 13, letterSpacing: 0 },
              ]}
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
        <View
          style={{ width: ringSz, height: ringSz, alignItems: 'center', justifyContent: 'center' }}
        >
          <Svg width={ringSz} height={ringSz} style={StyleSheet.absoluteFill}>
            <Circle
              cx={c}
              cy={c}
              r={rOut}
              stroke={accent}
              strokeWidth={1}
              strokeDasharray="3 3"
              strokeOpacity={0.55}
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
            <Circle cx={c - rOut * 0.65} cy={c + rOut * 0.35} r={1.4} fill="#ffffff" />
          </Svg>
          <AppText
            variant="caption"
            color={digitColor}
            style={[
              resolveAodFontStyle('serif'),
              { fontSize: compact ? 9 : 10, letterSpacing: -0.2 },
            ]}
          >
            09:41
          </AppText>
        </View>
      );
    }

    default:
      return null;
  }
});

function MiniToggle({
  label,
  sub,
  value,
  accent,
  onToggle,
}: {
  label: string;
  sub: string;
  value: boolean;
  accent: string;
  onToggle: () => void;
}) {
  return (
    <Pressable onPress={onToggle} style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <AppText variant="caption" weight="bold" color="#f4f4f5" style={{ fontSize: 13 }}>
          {label}
        </AppText>
        <AppText variant="caption" color="#71717a" style={{ fontSize: 11 }}>
          {sub}
        </AppText>
      </View>
      <View
        style={[
          styles.switchTrack,
          {
            backgroundColor: value ? `${accent}35` : 'rgba(255,255,255,0.07)',
            borderColor: value ? `${accent}88` : 'rgba(255,255,255,0.12)',
          },
        ]}
      >
        <View
          style={[
            styles.switchThumb,
            {
              backgroundColor: value ? accent : '#71717a',
              transform: [{ translateX: value ? 18 : 0 }],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

export function AodCustomizerModal({
  visible,
  onClose,
  onRequestUnlock,
  asOverlay = false,
  isLandscape = false,
  onToggleLandscape,
  viewportWidth,
  viewportHeight,
}: AodCustomizerModalProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { prefs, theme, dominantAccent, updatePrefs } = useMixer();
  const isSupporter = Boolean(prefs.supporterTier);

  const aod: AodConfig = { ...DEFAULT_AOD_CONFIG, ...(prefs.aod ?? {}) };
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!asOverlay) return;
    if (visible) {
      slideAnim.setValue(0);
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }).start();
    }
  }, [visible, isLandscape, asOverlay, slideAnim]);

  if (asOverlay && !visible) return null;

  const vpW = viewportWidth ?? winW;
  const vpH = viewportHeight ?? winH;

  // Landscape = docked right-hand side drawer; Portrait = bottom sheet
  const isLandscapeDrawer = asOverlay && isLandscape;

  const panelWidth = isLandscapeDrawer
    ? Math.max(264, Math.min(Math.round(vpW * 0.46), 370))
    : Math.min(vpW, 460);

  const panelHeight = isLandscapeDrawer
    ? vpH
    : Math.max(300, Math.round(vpH * (asOverlay ? 0.56 : 0.78)));

  // Exact horizontal padding (clears camera notch on right edge in rotated landscape)
  const padLeft = 16;
  const padRight = isLandscapeDrawer ? Math.max(insets.top, 16) : 16;
  const innerWidth = Math.max(200, panelWidth - padLeft - padRight - 2);

  // Exact pixel card & font-tile widths
  const gridGap = 8;
  const styleCardWidth = Math.floor((innerWidth - gridGap) / 2);
  const useTwoRowFonts = innerWidth < 310;
  const fontTileWidth = useTwoRowFonts
    ? Math.floor((innerWidth - gridGap) / 2)
    : Math.floor((innerWidth - gridGap * 3) / 4);

  const patchAod = (patch: Partial<AodConfig>) => {
    haptics.tick();
    updatePrefs({ aod: { ...aod, ...patch } });
  };

  const freeStyles = AOD_STYLES.filter((s) => !s.supporterOnly);
  const proStyles = AOD_STYLES.filter((s) => s.supporterOnly);

  const selectStyle = (preset: AodStylePreset) => {
    if (preset.supporterOnly && !isSupporter) {
      haptics.tick();
      if (!asOverlay) onClose();
      onRequestUnlock();
      return;
    }
    patchAod({ styleId: preset.id, fontId: preset.defaultFont });
  };

  const renderStyleCard = (preset: AodStylePreset) => {
    const locked = Boolean(preset.supporterOnly && !isSupporter);
    const active = aod.styleId === preset.id;
    return (
      <Pressable
        key={preset.id}
        onPress={() => selectStyle(preset)}
        style={({ pressed }) => [
          styles.styleCard,
          {
            width: styleCardWidth,
            backgroundColor: active ? `${dominantAccent}16` : 'rgba(255,255,255,0.03)',
            borderColor: active
              ? dominantAccent
              : locked
                ? 'rgba(250,204,21,0.22)'
                : 'rgba(255,255,255,0.08)',
            opacity: locked ? 0.8 : 1,
          },
          pressed && { transform: [{ scale: 0.97 }] },
        ]}
      >
        <View style={[styles.specStage, isLandscapeDrawer && styles.specStageCompact]}>
          <StyleMiniSpecimen
            styleId={preset.id}
            accent={dominantAccent}
            active={active}
            compact={isLandscapeDrawer}
          />
          <View style={styles.specCornerBadge}>
            {locked ? (
              <Lock size={11} color="#FACC15" />
            ) : active ? (
              <View style={[styles.activeCheckDot, { backgroundColor: dominantAccent }]}>
                <Check size={9} color="#0D0D0F" strokeWidth={3} />
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.styleCardFooter}>
          <AppText
            variant="caption"
            weight="bold"
            color={active ? '#ffffff' : '#e4e4e7'}
            numberOfLines={1}
            style={{ fontSize: 11.5 }}
          >
            {preset.name}
          </AppText>
        </View>
      </Pressable>
    );
  };

  const sheetBody = (
    <View
      style={[
        styles.sheet,
        isLandscapeDrawer ? styles.sheetLandscape : styles.sheetPortrait,
        {
          backgroundColor: theme.card,
          paddingLeft: padLeft,
          paddingRight: padRight,
          paddingTop: isLandscapeDrawer ? 14 : 10,
        },
      ]}
    >
      {!isLandscapeDrawer && <View style={styles.grabber} />}

      {/* Compact Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <AppText variant="h3" weight="bold" color="#ffffff">
            Customize AOD
          </AppText>
          <AppText variant="caption" color="#71717a" style={{ fontSize: 11 }} numberOfLines={1}>
            {isLandscapeDrawer
              ? 'Live preview on left'
              : asOverlay
                ? 'Changes apply live above'
                : 'Pick a clock style, font & brightness'}
          </AppText>
        </View>

        <View style={styles.headerActions}>
          {asOverlay && onToggleLandscape && (
            <Pressable
              onPress={onToggleLandscape}
              style={[
                styles.headerIconBtn,
                isLandscape && {
                  backgroundColor: `${dominantAccent}22`,
                  borderColor: `${dominantAccent}66`,
                },
              ]}
              accessibilityLabel={
                isLandscape ? 'Switch to portrait mode' : 'Switch to landscape mode'
              }
            >
              <RotateCw size={15} color={isLandscape ? dominantAccent : '#e4e4e7'} />
            </Pressable>
          )}

          <Pressable
            onPress={onClose}
            style={styles.headerIconBtn}
            accessibilityLabel="Done customizing"
          >
            <X size={16} color="#e4e4e7" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollBody,
          {
            paddingBottom: isLandscapeDrawer ? 20 : Math.max(insets.bottom, 16) + 20,
          },
        ]}
      >
        {/* 4 Free Default Screens */}
        <View style={styles.section}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            DEFAULT STYLES ({freeStyles.length})
          </AppText>
          <View style={styles.grid}>{freeStyles.map(renderStyleCard)}</View>
        </View>

        {/* 6 Premium Supporter Screens */}
        <View style={styles.section}>
          <View style={styles.proHeader}>
            <View style={styles.proHeaderLeft}>
              <Crown size={12} color="#FACC15" />
              <AppText variant="eyebrow" color="#FACC15" style={styles.sectionLabel}>
                SUPPORTER PRO ({proStyles.length})
              </AppText>
            </View>
            {!isSupporter && (
              <Pressable
                onPress={() => {
                  haptics.tick();
                  if (!asOverlay) onClose();
                  onRequestUnlock();
                }}
                style={styles.unlockPill}
              >
                <AppText variant="caption" weight="bold" color="#111113" style={{ fontSize: 10 }}>
                  Unlock
                </AppText>
              </Pressable>
            )}
          </View>
          <View style={styles.grid}>{proStyles.map(renderStyleCard)}</View>
        </View>

        {/* Clock Font Picker */}
        <View style={styles.section}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            CLOCK FONT
          </AppText>
          <View style={styles.fontGrid}>
            {AOD_FONT_OPTIONS.map((f) => {
              const active = aod.fontId === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => patchAod({ fontId: f.id })}
                  style={[
                    styles.fontTile,
                    {
                      width: fontTileWidth,
                      backgroundColor: active
                        ? `${dominantAccent}20`
                        : 'rgba(255,255,255,0.04)',
                      borderColor: active ? dominantAccent : 'rgba(255,255,255,0.08)',
                    },
                  ]}
                >
                  <AppText
                    variant="body"
                    color={active ? '#ffffff' : '#d4d4d8'}
                    style={[
                      resolveAodFontStyle(f.id),
                      {
                        fontSize: 15,
                        letterSpacing: f.id === 'condensed' ? -0.8 : -0.3,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {f.sample}
                  </AppText>
                  <AppText
                    variant="caption"
                    color={active ? dominantAccent : '#71717a'}
                    style={{ fontSize: 10 }}
                    numberOfLines={1}
                  >
                    {f.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Dim Brightness Presets */}
        <View style={styles.section}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            BRIGHTNESS
          </AppText>
          <View style={styles.pillRow}>
            {DIM_LEVELS.map((d) => {
              const active = Math.abs(aod.dimLevel - d.value) < 0.08;
              return (
                <Pressable
                  key={d.label}
                  onPress={() => patchAod({ dimLevel: d.value })}
                  style={[
                    styles.dimPill,
                    {
                      backgroundColor: active
                        ? `${dominantAccent}20`
                        : 'rgba(255,255,255,0.04)',
                      borderColor: active ? dominantAccent : 'rgba(255,255,255,0.08)',
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    weight="bold"
                    color={active ? dominantAccent : '#a1a1aa'}
                  >
                    {d.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Display Toggles */}
        <View style={styles.section}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            DISPLAY
          </AppText>
          <View style={styles.toggleCard}>
            <MiniToggle
              label="24-Hour Clock"
              sub="Use 24h format instead of 12h AM/PM"
              value={aod.use24Hour}
              accent={dominantAccent}
              onToggle={() => patchAod({ use24Hour: !aod.use24Hour })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label="Show Seconds"
              sub="Display live ticking seconds on wall clock"
              value={aod.showSeconds}
              accent={dominantAccent}
              onToggle={() => patchAod({ showSeconds: !aod.showSeconds })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label="Show Date"
              sub="Display weekday and date beneath the clock"
              value={aod.showDate}
              accent={dominantAccent}
              onToggle={() => patchAod({ showDate: !aod.showDate })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label="Show Scene & Sound Info"
              sub="Display active preset or sound layers"
              value={aod.showSceneName}
              accent={dominantAccent}
              onToggle={() => patchAod({ showSceneName: !aod.showSceneName })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label="Theme Accent Clock"
              sub="Tint AOD digits with your active theme color"
              value={aod.accentTint}
              accent={dominantAccent}
              onToggle={() => patchAod({ accentTint: !aod.accentTint })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label="OLED Pixel Shift"
              sub="Gently shift clock every 60s to protect display"
              value={aod.oledShift}
              accent={dominantAccent}
              onToggle={() => patchAod({ oledShift: !aod.oledShift })}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );

  // Landscape: docked right-side pane inside ZenFocusModal's 2-column split row (never overlaps preview)
  if (isLandscapeDrawer) {
    return (
      <Animated.View
        style={{
          width: panelWidth,
          height: '100%',
          zIndex: 50,
          elevation: 24,
          transform: [
            {
              translateX: slideAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [panelWidth, 0],
              }),
            },
          ],
          opacity: slideAnim,
        }}
      >
        {sheetBody}
      </Animated.View>
    );
  }

  // Portrait: bottom sheet overlay (unchanged)
  if (asOverlay) {
    return (
      <View pointerEvents="box-none" style={styles.overlayRootPortrait}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          style={{
            width: panelWidth,
            height: panelHeight,
            elevation: 24,
            transform: [
              {
                translateY: slideAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [panelHeight, 0],
                }),
              },
            ],
            opacity: slideAnim,
          }}
        >
          {sheetBody}
        </Animated.View>
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={{ width: panelWidth, height: panelHeight }}>{sheetBody}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRootPortrait: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    elevation: 24,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  sheetPortrait: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomWidth: 0,
  },
  sheetLandscape: {
    borderTopLeftRadius: 26,
    borderBottomLeftRadius: 26,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomWidth: 0,
  },
  scrollView: {
    flex: 1,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'center',
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 14,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
  },
  proHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  proHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  unlockPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: '#FACC15',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleCard: {
    borderRadius: 16,
    padding: 7,
    borderWidth: 1,
    gap: 7,
  },
  specStage: {
    height: 58,
    borderRadius: 11,
    backgroundColor: '#050507',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  specStageCompact: {
    height: 48,
  },
  specCornerBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
  },
  activeCheckDot: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  styleCardFooter: {
    paddingHorizontal: 3,
    paddingBottom: 1,
  },

  // Mini specimen styles
  specCenter: {
    alignItems: 'center',
    gap: 3,
  },
  specInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  specHairlineTrack: {
    width: 32,
    height: 2,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  specHairlineFill: {
    width: '65%',
    height: '100%',
  },
  specStackedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  specRail: {
    width: 2.5,
    borderRadius: 99,
  },
  specCursor: {
    width: 3.5,
    borderRadius: 1,
  },
  specSerifRule: {
    width: 26,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  specNeonPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 9,
    borderWidth: 1,
  },
  specWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    height: 13,
  },
  specWaveBar: {
    width: 2,
    borderRadius: 99,
  },
  specFlipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  specFlipTile: {
    width: 26,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  specFlipTileCompact: {
    width: 23,
    height: 28,
  },
  specFlipLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#000000',
    zIndex: 3,
  },

  fontGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fontTile: {
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 13,
    borderWidth: 1,
    gap: 2,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dimPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 13,
    borderWidth: 1,
  },
  toggleCard: {
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  switchTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
});