import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Check, Crown, Lock, Sparkles, X } from 'lucide-react-native';
import {
  AOD_FONT_OPTIONS,
  AOD_STYLES,
  DEFAULT_AOD_CONFIG,
  getAodFontStyle,
  type AodConfig,
  type AodStylePreset,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { AppText } from './AppText';
import { haptics } from '../utils/haptics';

interface AodCustomizerModalProps {
  visible: boolean;
  onClose: () => void;
  onRequestUnlock: () => void;
}

const DIM_LEVELS = [
  { label: 'Ultra Dim', value: 0.28 },
  { label: 'Balanced', value: 0.44 },
  { label: 'Clear', value: 0.66 },
];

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
        <AppText variant="body" weight="semiBold" color="#f4f4f5">
          {label}
        </AppText>
        <AppText variant="caption" color="#71717a">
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
}: AodCustomizerModalProps) {
  const { prefs, theme, dominantAccent, updatePrefs } = useMixer();
  const isSupporter = Boolean(prefs.supporterTier);

  const aod: AodConfig = { ...DEFAULT_AOD_CONFIG, ...(prefs.aod ?? {}) };

  const patchAod = (patch: Partial<AodConfig>) => {
    haptics.tick();
    updatePrefs({ aod: { ...aod, ...patch } });
  };

  const freeStyles = AOD_STYLES.filter((s) => !s.supporterOnly);
  const proStyles = AOD_STYLES.filter((s) => s.supporterOnly);

  const selectStyle = (preset: AodStylePreset) => {
    if (preset.supporterOnly && !isSupporter) {
      haptics.tick();
      onClose();
      onRequestUnlock();
      return;
    }
    patchAod({ styleId: preset.id, fontId: preset.defaultFont });
  };

  const clockColor =
    aod.accentTint || aod.styleId === 'neon_pulse'
      ? dominantAccent
      : '#f4f4f5';

  const previewTime = aod.use24Hour
    ? aod.showSeconds
      ? '22:45:18'
      : '22:45'
    : aod.showSeconds
    ? '10:45:18'
    : '10:45';

  const fontStyle = getAodFontStyle(aod.fontId);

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
            backgroundColor: active
              ? `${dominantAccent}18`
              : 'rgba(255,255,255,0.03)',
            borderColor: active
              ? dominantAccent
              : locked
              ? 'rgba(250,204,21,0.22)'
              : 'rgba(255,255,255,0.08)',
            opacity: locked ? 0.78 : 1,
          },
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
      >
        <View style={styles.styleCardTop}>
          <AppText
            variant="caption"
            weight="bold"
            color={active ? '#ffffff' : '#e4e4e7'}
            numberOfLines={1}
          >
            {preset.name}
          </AppText>
          {locked ? (
            <Lock size={12} color="#FACC15" />
          ) : active ? (
            <Check size={13} color={dominantAccent} />
          ) : null}
        </View>
        <AppText variant="caption" color="#71717a" style={{ fontSize: 11 }} numberOfLines={2}>
          {preset.subtitle}
        </AppText>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <AppText variant="h3" weight="bold" color="#ffffff">
                Zen AOD Screen
              </AppText>
              <AppText variant="caption" color="#71717a">
                Customize your dimmed Always-On Display
              </AppText>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#e4e4e7" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Live OLED Preview */}
            <View style={styles.previewFrame}>
              <View style={[styles.previewInner, { opacity: aod.dimLevel + 0.18 }]}>
                {aod.showSceneName && (
                  <AppText
                    variant="eyebrow"
                    color="#a1a1aa"
                    style={{ fontSize: 9, letterSpacing: 2 }}
                  >
                    {aod.styleId === 'cyber_matrix' ? '[ RAINY STUDIO ]' : 'RAINY STUDIO'}
                  </AppText>
                )}

                {aod.styleId === 'stacked' ? (
                  <View style={{ alignItems: 'center', marginVertical: 2 }}>
                    <AppText
                      variant="display"
                      color={clockColor}
                      style={[{ fontSize: 34, lineHeight: 34 }, fontStyle]}
                    >
                      {aod.use24Hour ? '22' : '10'}
                    </AppText>
                    <AppText
                      variant="display"
                      color={dominantAccent}
                      style={[{ fontSize: 34, lineHeight: 34 }, fontStyle]}
                    >
                      45
                    </AppText>
                  </View>
                ) : aod.styleId === 'flip_desk' ? (
                  <View style={styles.previewFlipRow}>
                    <View style={styles.previewFlipTile}>
                      <AppText
                        variant="display"
                        color={clockColor}
                        style={[{ fontSize: 28 }, fontStyle]}
                      >
                        {aod.use24Hour ? '22' : '10'}
                      </AppText>
                    </View>
                    <AppText variant="h3" color="#52525b">
                      :
                    </AppText>
                    <View style={styles.previewFlipTile}>
                      <AppText
                        variant="display"
                        color={clockColor}
                        style={[{ fontSize: 28 }, fontStyle]}
                      >
                        45
                      </AppText>
                    </View>
                  </View>
                ) : (
                  <View
                    style={[
                      aod.styleId === 'halo_ring' && [
                        styles.previewHalo,
                        { borderColor: `${dominantAccent}66` },
                      ],
                    ]}
                  >
                    <AppText
                      variant="display"
                      color={clockColor}
                      style={[
                        { fontSize: aod.showSeconds ? 32 : 40 },
                        fontStyle,
                        aod.styleId === 'neon_pulse' && {
                          textShadowColor: dominantAccent,
                          textShadowRadius: 14,
                        },
                      ]}
                    >
                      {previewTime}
                    </AppText>
                  </View>
                )}

                {(aod.styleId === 'horizon_split' || aod.styleId === 'classic_serif') && (
                  <View
                    style={[
                      styles.previewDivider,
                      {
                        backgroundColor:
                          aod.styleId === 'horizon_split'
                            ? dominantAccent
                            : 'rgba(255,255,255,0.18)',
                      },
                    ]}
                  />
                )}

                {aod.showDate && (
                  <AppText variant="caption" color="#a1a1aa" style={{ fontSize: 11 }}>
                    Sat, Dec 19
                  </AppText>
                )}
              </View>
              <View style={styles.previewBadge}>
                <AppText variant="eyebrow" color="#71717a" style={{ fontSize: 9 }}>
                  LIVE OLED PREVIEW
                </AppText>
              </View>
            </View>

            {/* 4 Free Default Screens */}
            <View style={styles.section}>
              <AppText variant="eyebrow" color="#71717a">
                DEFAULT AOD SCREENS ({freeStyles.length})
              </AppText>
              <View style={styles.grid}>{freeStyles.map(renderStyleCard)}</View>
            </View>

            {/* 6 Premium Supporter Screens */}
            <View style={styles.section}>
              <View style={styles.proHeader}>
                <View style={styles.proHeaderLeft}>
                  <Crown size={13} color="#FACC15" />
                  <AppText variant="eyebrow" color="#FACC15">
                    SUPPORTER PRO AOD ({proStyles.length})
                  </AppText>
                </View>
                {!isSupporter && (
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      onClose();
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
              <AppText variant="eyebrow" color="#71717a">
                CLOCK FONT
              </AppText>
              <View style={styles.pillRow}>
                {AOD_FONT_OPTIONS.map((f) => {
                  const active = aod.fontId === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => patchAod({ fontId: f.id })}
                      style={[
                        styles.fontTile,
                        {
                          backgroundColor: active
                            ? `${dominantAccent}20`
                            : 'rgba(255,255,255,0.04)',
                          borderColor: active
                            ? dominantAccent
                            : 'rgba(255,255,255,0.08)',
                        },
                      ]}
                    >
                      <AppText
                        variant="body"
                        color={active ? '#ffffff' : '#d4d4d8'}
                        style={[getAodFontStyle(f.id), { fontSize: 16, letterSpacing: 0 }]}
                      >
                        {f.sample}
                      </AppText>
                      <AppText variant="caption" color="#71717a" style={{ fontSize: 10 }}>
                        {f.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Dim Brightness Presets */}
            <View style={styles.section}>
              <AppText variant="eyebrow" color="#71717a">
                DIM BRIGHTNESS
              </AppText>
              <View style={styles.pillRow}>
                {DIM_LEVELS.map((d) => {
                  const active = Math.abs(aod.dimLevel - d.value) < 0.05;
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
                          borderColor: active
                            ? dominantAccent
                            : 'rgba(255,255,255,0.08)',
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

            {/* Feature Toggles */}
            <View style={styles.section}>
              <AppText variant="eyebrow" color="#71717a">
                DISPLAY FEATURES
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
                  label="Show Active Scene"
                  sub="Display current mix or preset name"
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
                  sub="Subtly shift clock every 60s to protect display"
                  value={aod.oledShift}
                  accent={dominantAccent}
                  onToggle={() => patchAod({ oledShift: !aod.oledShift })}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 18,
    paddingBottom: 28,
  },
  previewFrame: {
    height: 152,
    borderRadius: 22,
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  previewBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
  },
  previewHalo: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 99,
    borderWidth: 1,
  },
  previewDivider: {
    width: 48,
    height: 2,
    borderRadius: 99,
    marginVertical: 3,
  },
  previewFlipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 2,
  },
  previewFlipTile: {
    backgroundColor: '#111113',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  section: {
    gap: 10,
  },
  proHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  proHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    width: '48.6%',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  styleCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fontTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 3,
  },
  dimPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  toggleCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 12,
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