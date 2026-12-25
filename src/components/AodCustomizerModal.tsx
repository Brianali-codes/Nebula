import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { Check, Crown, Lock, RotateCw, X } from 'lucide-react-native';
import {
  AOD_FONT_OPTIONS,
  AOD_STYLES,
  DEFAULT_AOD_CONFIG,
  type AodConfig,
  type AodStylePreset,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { useT, type TranslationKey } from '../i18n';
import { resolveAodFontStyle } from './AodClockFace';
import { StyleMiniSpecimen } from './AodSpecimens';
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

const DIM_LEVELS: { labelKey: TranslationKey; value: number }[] = [
  { labelKey: 'onboarding.dimSoft', value: 0.44 },
  { labelKey: 'onboarding.dimBalanced', value: 0.64 },
  { labelKey: 'onboarding.dimBright', value: 0.86 },
];

const FREE_STYLES = AOD_STYLES.filter((s) => !s.supporterOnly);
const PRO_STYLES = AOD_STYLES.filter((s) => s.supporterOnly);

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
  const { t } = useT();
  const isSupporter = Boolean(prefs.supporterTier);

  const aod: AodConfig = useMemo(
    () => ({ ...DEFAULT_AOD_CONFIG, ...(prefs.aod ?? {}) }),
    [prefs.aod]
  );

  const [styleTab, setStyleTab] = useState<'free' | 'pro'>(() => {
    const activePreset = AOD_STYLES.find((s) => s.id === aod.styleId);
    return activePreset?.supporterOnly ? 'pro' : 'free';
  });

  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    const activePreset = AOD_STYLES.find((s) => s.id === aod.styleId);
    setStyleTab(activePreset?.supporterOnly ? 'pro' : 'free');
  }, [visible]);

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

  const isLandscapeDrawer = asOverlay && isLandscape;

  const panelWidth = isLandscapeDrawer
    ? Math.max(264, Math.min(Math.round(vpW * 0.46), 370))
    : Math.min(vpW, 460);

  const panelHeight = isLandscapeDrawer
    ? vpH
    : Math.max(300, Math.round(vpH * (asOverlay ? 0.56 : 0.78)));

  const padLeft = 16;
  const padRight = isLandscapeDrawer ? Math.max(insets.top, 16) : 16;
  const innerWidth = Math.max(200, panelWidth - padLeft - padRight - 2);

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

  const visibleStyles = styleTab === 'free' ? FREE_STYLES : PRO_STYLES;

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
            {t('aod.customizeTitle')}
          </AppText>
          <AppText variant="caption" color="#71717a" style={{ fontSize: 11 }} numberOfLines={1}>
            {isLandscapeDrawer
              ? t('aod.livePreviewLeft')
              : asOverlay
                ? t('aod.livePreviewAbove')
                : t('aod.pickStyleSub')}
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
            >
              <RotateCw size={15} color={isLandscape ? dominantAccent : '#e4e4e7'} />
            </Pressable>
          )}

          <Pressable
            onPress={onClose}
            style={styles.headerIconBtn}
            accessibilityLabel={t('common.done')}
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
        {/* Default / Pro Filter Tabs */}
        <View style={styles.section}>
          <View style={styles.tabBarRow}>
            <View style={styles.tabSwitch}>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setStyleTab('free');
                }}
                style={[
                  styles.tabBtn,
                  styleTab === 'free' && {
                    backgroundColor: `${dominantAccent}22`,
                    borderColor: `${dominantAccent}66`,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  weight="bold"
                  color={styleTab === 'free' ? '#ffffff' : '#a1a1aa'}
                  style={{ fontSize: 11.5 }}
                >
                  {t('aod.tabDefault', { count: FREE_STYLES.length })}
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.tick();
                  setStyleTab('pro');
                }}
                style={[
                  styles.tabBtn,
                  styleTab === 'pro' && {
                    backgroundColor: 'rgba(250,204,21,0.16)',
                    borderColor: 'rgba(250,204,21,0.55)',
                  },
                ]}
              >
                <Crown size={11} color={styleTab === 'pro' ? '#FACC15' : '#a1a1aa'} />
                <AppText
                  variant="caption"
                  weight="bold"
                  color={styleTab === 'pro' ? '#FACC15' : '#a1a1aa'}
                  style={{ fontSize: 11.5 }}
                >
                  {t('aod.tabPro', { count: PRO_STYLES.length })}
                </AppText>
              </Pressable>
            </View>

            {styleTab === 'pro' && !isSupporter && (
              <Pressable
                onPress={() => {
                  haptics.tick();
                  if (!asOverlay) onClose();
                  onRequestUnlock();
                }}
                style={styles.unlockPill}
              >
                <AppText variant="caption" weight="bold" color="#111113" style={{ fontSize: 10 }}>
                  {t('mixer.unlock')}
                </AppText>
              </Pressable>
            )}
          </View>

          <View style={styles.grid}>{visibleStyles.map(renderStyleCard)}</View>
        </View>

        {/* Clock Font Picker */}
        <View style={styles.section}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('onboarding.clockFont')}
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
            {t('onboarding.brightness')}
          </AppText>
          <View style={styles.pillRow}>
            {DIM_LEVELS.map((d) => {
              const active = Math.abs(aod.dimLevel - d.value) < 0.08;
              return (
                <Pressable
                  key={d.labelKey}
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
                    {t(d.labelKey)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Display Toggles */}
        <View style={styles.section}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('aod.display')}
          </AppText>
          <View style={styles.toggleCard}>
            <MiniToggle
              label={t('onboarding.clock24h')}
              sub={t('onboarding.clock24hSub')}
              value={aod.use24Hour}
              accent={dominantAccent}
              onToggle={() => patchAod({ use24Hour: !aod.use24Hour })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label={t('aod.showSeconds')}
              sub={t('aod.showSecondsSub')}
              value={aod.showSeconds}
              accent={dominantAccent}
              onToggle={() => patchAod({ showSeconds: !aod.showSeconds })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label={t('onboarding.showDate')}
              sub={t('onboarding.showDateSub')}
              value={aod.showDate}
              accent={dominantAccent}
              onToggle={() => patchAod({ showDate: !aod.showDate })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label={t('aod.showSceneInfo')}
              sub={t('aod.showSceneInfoSub')}
              value={aod.showSceneName}
              accent={dominantAccent}
              onToggle={() => patchAod({ showSceneName: !aod.showSceneName })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label={t('aod.accentClock')}
              sub={t('aod.accentClockSub')}
              value={aod.accentTint}
              accent={dominantAccent}
              onToggle={() => patchAod({ accentTint: !aod.accentTint })}
            />
            <View style={styles.divider} />
            <MiniToggle
              label={t('aod.oledShift')}
              sub={t('aod.oledShiftSub')}
              value={aod.oledShift}
              accent={dominantAccent}
              onToggle={() => patchAod({ oledShift: !aod.oledShift })}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );

  // Landscape: docked right-side pane inside ZenFocusModal's 2-column split row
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

  // Portrait: bottom sheet overlay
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
  tabBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tabSwitch: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  unlockPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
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