import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  Linking,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  FileText,
  Lock,
  X,
} from 'lucide-react-native';
import { TRACKS, type TrackId } from '../audio/mixerEngine';
import {
  AOD_FONT_OPTIONS,
  AOD_STYLES,
  BUILT_IN_PRESETS,
  DEFAULT_AOD_CONFIG,
  renderTrackIcon,
  THEMES,
  type AodConfig,
  type AodStyleId,
  type AodStylePreset,
  type ThemePalette,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { resolveAodFontStyle } from '../components/AodClockFace';
import { EqualizerBars, TactileFader } from '../components/TactileFader';
import { AppText } from '../components/AppText';
import { haptics } from '../utils/haptics';

const TOTAL_STEPS = 4;
const CARD_HEIGHT = 148;
const CARD_GAP = 12;

const AOD_DIM_LEVELS = [
  { label: 'Soft', value: 0.44 },
  { label: 'Balanced', value: 0.64 },
  { label: 'Bright', value: 0.86 },
];

interface MockEffectTile {
  id: TrackId;
  name: string;
  volume: number;
  accent: string;
  locked?: boolean;
}

const LEFT_EFFECT_TILES: MockEffectTile[] = [
  { id: 'rain', name: 'Rain', volume: 0.68, accent: '#38bdf8' },
  { id: 'brown', name: 'Brown Noise', volume: 0.54, accent: '#F5A665' },
  { id: 'forest_stream', name: 'Stream', volume: 0.46, accent: '#34d399' },
  { id: 'asmr_keyboard', name: 'Mechanical Keys', volume: 0, accent: '#facc15', locked: true },
  { id: 'fireplace', name: 'Fireplace', volume: 0.72, accent: '#fb923c' },
  { id: 'cafe', name: 'Coffee Shop', volume: 0, accent: '#e4e4e7' },
];

const RIGHT_EFFECT_TILES: MockEffectTile[] = [
  { id: 'thunder', name: 'Thunder', volume: 0.35, accent: '#a78bfa' },
  { id: 'vinyl', name: 'Vinyl Crackle', volume: 0.42, accent: '#F472B6' },
  { id: 'ocean_waves', name: 'Ocean Waves', volume: 0.64, accent: '#22d3ee' },
  { id: 'train', name: 'Night Train', volume: 0, accent: '#94a3b8' },
  { id: 'asmr_purr', name: 'Cat Purr', volume: 0, accent: '#facc15', locked: true },
  { id: 'wind_chimes', name: 'Wind Chimes', volume: 0.3, accent: '#34d399' },
];

const CYCLE_HEIGHT = LEFT_EFFECT_TILES.length * (CARD_HEIGHT + CARD_GAP);
const NOOP = () => {};

const PRIVACY_POLICY_TEXT = `Last updated: December 2026

1. 100% Local & Offline
Nebula runs entirely on your device. We do not collect, transmit, store, or sell any personal data, usage analytics, crash telemetry, or audio recordings.

2. Local Storage
Your theme preference, custom sound mixes, insights, and timer settings are stored strictly on your device via local storage. Uninstalling the app permanently deletes this data.

3. Permissions
- Notifications (Optional, Android 13+): Used solely to display media playback controls on your lock screen and alert you when a focus or sleep timer finishes.
- No Microphone, Location, or Contacts access is ever requested.

4. Third-Party Services
Nebula contains zero third-party ad networks, tracking SDKs, or cloud accounts.`;

const TERMS_TEXT = `Last updated: December 2026

1. Acceptance of Terms
By using Nebula, you agree to these terms. Nebula is provided as an offline ambient soundscape and focus timer application.

2. Safe Listening
Please listen at comfortable volume levels, especially when using headphones for extended focus or sleep sessions. Do not use Nebula while driving or operating machinery where ambient audio could reduce situational awareness.

3. No Warranty
Nebula is provided "as is" without warranties of any kind. We are not liable for missed alarms, interrupted sleep timers due to device battery optimization, or data loss if you clear app storage.

4. Open & Personal Use
Custom soundscape presets you export as JSON belong to you and may be backed up or shared freely.`;

/** Visual specimen for each of the 4 free default AOD clock faces */
function FreeAodSpecimen({
  styleId,
  accent,
  active,
}: {
  styleId: AodStyleId;
  accent: string;
  active: boolean;
}) {
  const digitColor = active ? '#ffffff' : '#d4d4d8';

  switch (styleId) {
    case 'minimal':
      return (
        <View style={styles.specCenter}>
          <AppText
            variant="h2"
            color={digitColor}
            style={[resolveAodFontStyle('sans'), { fontSize: 23, letterSpacing: -1 }]}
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
          <View style={[styles.specRail, { backgroundColor: accent }]} />
          <View style={{ alignItems: 'center' }}>
            <AppText
              variant="body"
              color={digitColor}
              style={[
                resolveAodFontStyle('condensed'),
                { fontSize: 17, lineHeight: 17, letterSpacing: -0.6 },
              ]}
            >
              09
            </AppText>
            <AppText
              variant="body"
              color={accent}
              style={[
                resolveAodFontStyle('condensed'),
                { fontSize: 17, lineHeight: 17, letterSpacing: -0.6 },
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
            style={[resolveAodFontStyle('mono'), { fontSize: 20, letterSpacing: -0.5 }]}
          >
            09:41
          </AppText>
          <View style={[styles.specCursor, { backgroundColor: accent }]} />
        </View>
      );

    case 'classic_serif':
    default:
      return (
        <View style={styles.specCenter}>
          <AppText
            variant="h2"
            color={digitColor}
            style={[resolveAodFontStyle('serif'), { fontSize: 23, letterSpacing: -0.4 }]}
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
  }
}

/** 1:1 non-interactive clone of MixerScreen's BentoSoundTile */
function MockBentoSoundTile({
  tile,
  cardBg,
  width,
}: {
  tile: MockEffectTile;
  cardBg: string;
  width: number;
}) {
  const locked = Boolean(tile.locked);
  const active = !locked && tile.volume > 0.01;

  return (
    <View
      style={[
        styles.bentoCard,
        {
          width,
          height: CARD_HEIGHT,
          backgroundColor: cardBg,
          borderColor: locked
            ? 'rgba(250,204,21,0.18)'
            : active
              ? `${tile.accent}44`
              : 'rgba(255,255,255,0.06)',
          opacity: locked ? 0.78 : 1,
        },
      ]}
    >
      {active && (
        <View
          pointerEvents="none"
          style={[
            styles.bentoGlowFill,
            {
              width: `${Math.round(tile.volume * 100)}%`,
              backgroundColor: `${tile.accent}0E`,
            },
          ]}
        />
      )}

      <View style={styles.bentoTapArea}>
        <View style={styles.bentoTop}>
          <View
            style={[
              styles.circularIconBadge,
              {
                backgroundColor: locked
                  ? 'rgba(250,204,21,0.1)'
                  : active
                    ? `${tile.accent}24`
                    : 'rgba(255,255,255,0.05)',
                borderColor: locked
                  ? 'rgba(250,204,21,0.28)'
                  : active
                    ? `${tile.accent}55`
                    : 'rgba(255,255,255,0.07)',
              },
            ]}
          >
            {renderTrackIcon(tile.id, locked ? '#a1a1aa' : active ? tile.accent : '#71717a', 18)}
          </View>

          {locked ? (
            <View style={styles.lockPill}>
              <Lock size={10} color="#FACC15" />
              <AppText variant="eyebrow" weight="extraBold" color="#FACC15" style={styles.lockCap}>
                ASMR
              </AppText>
            </View>
          ) : (
            <View style={styles.bentoPctCluster}>
              {active && <EqualizerBars active color={tile.accent} />}
              <AppText
                variant="numeric"
                color={active ? '#ffffff' : '#52525b'}
                style={styles.bentoPct}
              >
                {active ? `${Math.round(tile.volume * 100)}%` : 'OFF'}
              </AppText>
            </View>
          )}
        </View>

        <AppText variant="h3" color={active ? '#f4f4f5' : '#a1a1aa'} numberOfLines={1}>
          {tile.name}
        </AppText>
      </View>

      {locked ? (
        <View style={styles.lockedBar}>
          <Lock size={11} color="#FACC15" />
          <AppText variant="caption" weight="bold" color="#FACC15" style={{ fontSize: 10 }}>
            Supporter
          </AppText>
        </View>
      ) : (
        <TactileFader value={tile.volume} accent={tile.accent} height={28} onChange={NOOP} />
      )}
    </View>
  );
}

function EffectsSquircleMockup({
  bgColor,
  cardBg,
  accent,
  tileWidth,
}: {
  bgColor: string;
  cardBg: string;
  accent: string;
  tileWidth: number;
}) {
  const leftDownAnim = useRef(new Animated.Value(0)).current;
  const rightUpAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    leftDownAnim.setValue(0);
    rightUpAnim.setValue(0);

    const downLoop = Animated.loop(
      Animated.timing(leftDownAnim, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    const upLoop = Animated.loop(
      Animated.timing(rightUpAnim, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );

    downLoop.start();
    upLoop.start();
    return () => {
      downLoop.stop();
      upLoop.stop();
    };
  }, [leftDownAnim, rightUpAnim]);

  const leftLoopTiles = useMemo(() => [...LEFT_EFFECT_TILES, ...LEFT_EFFECT_TILES], []);
  const rightLoopTiles = useMemo(() => [...RIGHT_EFFECT_TILES, ...RIGHT_EFFECT_TILES], []);

  return (
    <View pointerEvents="none" style={styles.squircleOuter}>
      <View
        style={[
          styles.squircleFrame,
          {
            backgroundColor: bgColor,
            borderColor: `${accent}33`,
          },
        ]}
      >
        <View style={styles.slantBoard}>
          {/* Left column: endless DOWN */}
          <Animated.View
            style={[
              styles.slantCol,
              {
                transform: [
                  {
                    translateY: leftDownAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-CYCLE_HEIGHT, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {leftLoopTiles.map((tile, idx) => (
              <View key={`l-${tile.id}-${idx}`} style={{ marginBottom: CARD_GAP }}>
                <MockBentoSoundTile tile={tile} cardBg={cardBg} width={tileWidth} />
              </View>
            ))}
          </Animated.View>

          {/* Right column: endless UP */}
          <Animated.View
            style={[
              styles.slantCol,
              {
                transform: [
                  {
                    translateY: rightUpAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -CYCLE_HEIGHT],
                    }),
                  },
                ],
              },
            ]}
          >
            {rightLoopTiles.map((tile, idx) => (
              <View key={`r-${tile.id}-${idx}`} style={{ marginBottom: CARD_GAP }}>
                <MockBentoSoundTile tile={tile} cardBg={cardBg} width={tileWidth} />
              </View>
            ))}
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

export function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const { prefs, theme, dominantAccent, updatePrefs, applyMix } = useMixer();

  const [step, setStep] = useState(0);
  const [notifGranted, setNotifGranted] = useState(
    Platform.OS !== 'android' || Number(Platform.Version) < 33
  );
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const pulseAnim = useRef(new Animated.Value(0)).current;
  const stepFade = useRef(new Animated.Value(1)).current;
  const stepSlide = useRef(new Animated.Value(0)).current;

  const innerWidth = Math.min(width, 560) - 48;
  const bentoTileWidth = Math.max(142, Math.floor((innerWidth - CARD_GAP) / 2));

  // Sync with actual Android notification permission on mount & when returning from Settings
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    let mounted = true;
    const checkPermission = async () => {
      if (Number(Platform.Version) < 33) {
        if (mounted) setNotifGranted(true);
        return;
      }
      try {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (mounted) setNotifGranted(granted);
      } catch {
        // Ignore check errors
      }
    };

    checkPermission();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') checkPermission();
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    stepFade.setValue(0);
    stepSlide.setValue(16);
    Animated.parallel([
      Animated.timing(stepFade, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(stepSlide, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start();
  }, [step, stepFade, stepSlide]);

  const requestAndroidNotifications = async () => {
    if (notifGranted) return;
    haptics.light();
    if (Platform.OS !== 'android' || Number(Platform.Version) < 33) {
      setNotifGranted(true);
      return;
    }
    try {
      const alreadyGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      if (alreadyGranted) {
        setNotifGranted(true);
        return;
      }

      const res = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      if (res === PermissionsAndroid.RESULTS.GRANTED) {
        setNotifGranted(true);
      } else if (res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        Linking.openSettings().catch(() => {});
      }
    } catch {
      setNotifGranted(false);
    }
  };

  const handleNext = () => {
    haptics.light();
    if (step < TOTAL_STEPS - 1) setStep((s) => s + 1);
  };

  const handleBack = () => {
    haptics.tick();
    if (step > 0) setStep((s) => s - 1);
  };

  const handleFinish = async () => {
    if (!acceptedLegal) return;
    haptics.medium();
    await updatePrefs({ hasOnboarded: true });
  };

  const activeAccent = step === 1 ? dominantAccent : theme.accent;
  const canContinue = step < TOTAL_STEPS - 1 ? true : acceptedLegal;

  const standardThemes = useMemo(
    () => (Object.values(THEMES) as ThemePalette[]).filter((t) => !t.supporterOnly),
    []
  );

  // Strictly the 4 free default AOD styles (no premium/supporter styles)
  const freeAodStyles = useMemo<AodStylePreset[]>(
    () => AOD_STYLES.filter((s) => !s.supporterOnly),
    []
  );

  const aod: AodConfig = { ...DEFAULT_AOD_CONFIG, ...(prefs.aod ?? {}) };

  const patchAod = (patch: Partial<AodConfig>) => {
    haptics.tick();
    updatePrefs({ aod: { ...aod, ...patch } });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      {/* Ambient Atmospheric Glow */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ambientGlow,
          {
            backgroundColor: activeAccent,
            opacity: pulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.09, 0.2],
            }),
            transform: [
              {
                scale: pulseAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.95, 1.12],
                }),
              },
            ],
          },
        ]}
      />

      {/* Minimal 4-Segment Progress Bars */}
      <View style={styles.topBar}>
        <View style={styles.progressTrackRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <View
                key={idx}
                style={[
                  styles.progressSegment,
                  {
                    backgroundColor:
                      active || done ? activeAccent : 'rgba(255,255,255,0.12)',
                    opacity: done ? 0.5 : 1,
                    flex: active ? 2 : 1,
                  },
                ]}
              />
            );
          })}
        </View>
      </View>

      {/* STEP 0: Text on top + Squircle-clipped endless slanted Mixer cards on bottom */}
      {step === 0 ? (
        <View style={styles.stepZeroLayout}>
          <Animated.View
            style={[
              styles.introHeader,
              {
                opacity: stepFade,
                transform: [{ translateY: stepSlide }],
              },
            ]}
          >
            <AppText variant="eyebrow" color={activeAccent} style={styles.introEyebrow}>
              NEBULA
            </AppText>
            <AppText variant="display" color="#ffffff" style={styles.introHeadline}>
              Design your{'\n'}quiet.
            </AppText>
            <AppText variant="body" color="#a1a1aa" style={styles.introSub}>
              Blend gapless rain, noise, and lo-fi layers into your own ambient
              soundscape—with Pomodoro focus dials, gentle sleep fade-outs, and a
              dimmed OLED Always-On Display. Completely offline, with zero ads or tracking.
            </AppText>
          </Animated.View>

          <EffectsSquircleMockup
            bgColor={theme.bg}
            cardBg={theme.card}
            accent={activeAccent}
            tileWidth={bentoTileWidth}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.stage,
              {
                opacity: stepFade,
                transform: [{ translateY: stepSlide }],
              },
            ]}
          >
            {/* STEP 1: TUNE YOUR SPACE */}
            {step === 1 && (
              <View style={styles.sectionStack}>
                <View style={styles.editorialHeader}>
                  <AppText variant="h1" color="#ffffff" style={styles.stepTitle}>
                    Tune your space.
                  </AppText>
                  <AppText variant="body" color="#a1a1aa">
                    Pick a palette and a starting scene.
                  </AppText>
                </View>

                <View style={styles.block}>
                  <AppText variant="eyebrow" color="#71717a">
                    PALETTE
                  </AppText>
                  <View style={styles.swatchRow}>
                    {standardThemes.map((t) => {
                      const selected = t.id === prefs.theme;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => {
                            haptics.tick();
                            updatePrefs({ theme: t.id });
                          }}
                          style={({ pressed }) => [
                            styles.swatchItem,
                            {
                              backgroundColor: theme.card,
                              borderColor: selected ? t.accent : 'rgba(255,255,255,0.07)',
                            },
                            pressed && { transform: [{ scale: 0.96 }] },
                          ]}
                        >
                          <View style={[styles.swatchCircle, { backgroundColor: t.accent }]}>
                            {selected && <Check size={12} color="#0D0D0F" strokeWidth={3} />}
                          </View>
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={selected ? '#ffffff' : '#a1a1aa'}
                            numberOfLines={1}
                          >
                            {t.label.split(' ')[1] ?? t.label}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.block}>
                  <AppText variant="eyebrow" color="#71717a">
                    STARTING SCENE
                  </AppText>
                  <View style={styles.vibeGrid}>
                    {BUILT_IN_PRESETS.slice(0, 4).map((preset) => {
                      const selected = prefs.startupPresetId === preset.id;
                      const layers = TRACKS.filter((t) => (preset.mix[t.id] ?? 0) > 0.05);
                      return (
                        <Pressable
                          key={preset.id}
                          onPress={() => {
                            haptics.tick();
                            updatePrefs({ startupPresetId: preset.id });
                            applyMix(preset.mix);
                          }}
                          style={({ pressed }) => [
                            styles.vibeCard,
                            {
                              backgroundColor: theme.card,
                              borderColor: selected
                                ? `${activeAccent}88`
                                : 'rgba(255,255,255,0.07)',
                            },
                            pressed && { transform: [{ scale: 0.97 }] },
                          ]}
                        >
                          <View style={styles.vibeTop}>
                            <AppText
                              variant="body"
                              weight="bold"
                              color={selected ? '#ffffff' : '#e4e4e7'}
                              numberOfLines={1}
                            >
                              {preset.name}
                            </AppText>
                            <AppText
                              variant="caption"
                              color="#71717a"
                              style={{ fontSize: 11 }}
                              numberOfLines={1}
                            >
                              {preset.tag}
                            </AppText>
                          </View>

                          <View style={styles.vibeSpectrum}>
                            {layers.map((l) => (
                              <View
                                key={l.id}
                                style={[
                                  styles.vibeSeg,
                                  {
                                    flex: Math.max(0.1, preset.mix[l.id] ?? 0.1),
                                    backgroundColor: l.accent,
                                    opacity: selected ? 1 : 0.5,
                                  },
                                ]}
                              />
                            ))}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}

            {/* STEP 2: ALWAYS-ON DISPLAY (4 FREE DEFAULT OPTIONS) */}
            {step === 2 && (
              <View style={styles.sectionStack}>
                <View style={styles.editorialHeader}>
                  <AppText variant="h1" color="#ffffff" style={styles.stepTitle}>
                    Set your bedside clock.
                  </AppText>
                  <AppText variant="body" color="#a1a1aa">
                    Choose your dimmed OLED Always-On Display style. You can tweak it anytime in
                    Zen Mode.
                  </AppText>
                </View>

                {/* 4 Free Default AOD Faces */}
                <View style={styles.block}>
                  <AppText variant="eyebrow" color="#71717a">
                    CLOCK STYLE
                  </AppText>
                  <View style={styles.aodGrid}>
                    {freeAodStyles.map((preset) => {
                      const selected = aod.styleId === preset.id;
                      return (
                        <Pressable
                          key={preset.id}
                          onPress={() =>
                            patchAod({ styleId: preset.id, fontId: preset.defaultFont })
                          }
                          style={({ pressed }) => [
                            styles.aodStyleCard,
                            {
                              backgroundColor: selected ? `${activeAccent}16` : theme.card,
                              borderColor: selected
                                ? activeAccent
                                : 'rgba(255,255,255,0.08)',
                            },
                            pressed && { transform: [{ scale: 0.97 }] },
                          ]}
                        >
                          <View style={styles.specStage}>
                            <FreeAodSpecimen
                              styleId={preset.id}
                              accent={activeAccent}
                              active={selected}
                            />
                            {selected && (
                              <View
                                style={[
                                  styles.specCheckBadge,
                                  { backgroundColor: activeAccent },
                                ]}
                              >
                                <Check size={9} color="#0D0D0F" strokeWidth={3} />
                              </View>
                            )}
                          </View>
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={selected ? '#ffffff' : '#d4d4d8'}
                            numberOfLines={1}
                            style={{ paddingHorizontal: 4 }}
                          >
                            {preset.name}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Clock Font */}
                <View style={styles.block}>
                  <AppText variant="eyebrow" color="#71717a">
                    CLOCK FONT
                  </AppText>
                  <View style={styles.aodPillRow}>
                    {AOD_FONT_OPTIONS.map((f) => {
                      const active = aod.fontId === f.id;
                      return (
                        <Pressable
                          key={f.id}
                          onPress={() => patchAod({ fontId: f.id })}
                          style={({ pressed }) => [
                            styles.aodFontTile,
                            {
                              backgroundColor: active ? `${activeAccent}20` : theme.card,
                              borderColor: active
                                ? activeAccent
                                : 'rgba(255,255,255,0.08)',
                            },
                            pressed && { transform: [{ scale: 0.97 }] },
                          ]}
                        >
                          <AppText
                            variant="body"
                            color={active ? '#ffffff' : '#d4d4d8'}
                            style={[
                              resolveAodFontStyle(f.id),
                              {
                                fontSize: 17,
                                letterSpacing: f.id === 'condensed' ? -1 : -0.4,
                              },
                            ]}
                          >
                            {f.sample}
                          </AppText>
                          <AppText
                            variant="caption"
                            color={active ? activeAccent : '#71717a'}
                            style={{ fontSize: 10 }}
                          >
                            {f.label}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Brightness */}
                <View style={styles.block}>
                  <AppText variant="eyebrow" color="#71717a">
                    BRIGHTNESS
                  </AppText>
                  <View style={styles.aodPillRow}>
                    {AOD_DIM_LEVELS.map((d) => {
                      const active = Math.abs(aod.dimLevel - d.value) < 0.08;
                      return (
                        <Pressable
                          key={d.label}
                          onPress={() => patchAod({ dimLevel: d.value })}
                          style={({ pressed }) => [
                            styles.aodDimPill,
                            {
                              backgroundColor: active ? `${activeAccent}20` : theme.card,
                              borderColor: active
                                ? activeAccent
                                : 'rgba(255,255,255,0.08)',
                            },
                            pressed && { transform: [{ scale: 0.97 }] },
                          ]}
                        >
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={active ? activeAccent : '#a1a1aa'}
                          >
                            {d.label}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Quick AOD Format Toggles */}
                <View style={[styles.setupCard, { backgroundColor: theme.card }]}>
                  <Pressable
                    onPress={() => patchAod({ use24Hour: !aod.use24Hour })}
                    style={styles.setupRow}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="body" weight="bold" color="#f4f4f5">
                        24-Hour Clock
                      </AppText>
                      <AppText variant="caption" color="#71717a">
                        Use 24h format instead of AM/PM
                      </AppText>
                    </View>
                    <View
                      style={[
                        styles.toggleTrack,
                        {
                          backgroundColor: aod.use24Hour
                            ? `${activeAccent}35`
                            : 'rgba(255,255,255,0.08)',
                          borderColor: aod.use24Hour
                            ? `${activeAccent}88`
                            : 'rgba(255,255,255,0.12)',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.toggleThumb,
                          {
                            backgroundColor: aod.use24Hour ? activeAccent : '#71717a',
                            transform: [{ translateX: aod.use24Hour ? 18 : 0 }],
                          },
                        ]}
                      />
                    </View>
                  </Pressable>

                  <View style={styles.cardDivider} />

                  <Pressable
                    onPress={() => patchAod({ showDate: !aod.showDate })}
                    style={styles.setupRow}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="body" weight="bold" color="#f4f4f5">
                        Show Date
                      </AppText>
                      <AppText variant="caption" color="#71717a">
                        Display weekday and date beneath the clock
                      </AppText>
                    </View>
                    <View
                      style={[
                        styles.toggleTrack,
                        {
                          backgroundColor: aod.showDate
                            ? `${activeAccent}35`
                            : 'rgba(255,255,255,0.08)',
                          borderColor: aod.showDate
                            ? `${activeAccent}88`
                            : 'rgba(255,255,255,0.12)',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.toggleThumb,
                          {
                            backgroundColor: aod.showDate ? activeAccent : '#71717a',
                            transform: [{ translateX: aod.showDate ? 18 : 0 }],
                          },
                        ]}
                      />
                    </View>
                  </Pressable>
                </View>
              </View>
            )}

            {/* STEP 3: PLAYBACK & PRIVACY/TERMS */}
            {step === 3 && (
              <View style={styles.sectionStack}>
                <View style={styles.editorialHeader}>
                  <AppText variant="h1" color="#ffffff" style={styles.stepTitle}>
                    You&apos;re all set.
                  </AppText>
                  <AppText variant="body" color="#a1a1aa">
                    Configure playback and confirm our local-first privacy commitment.
                  </AppText>
                </View>

                <View style={[styles.setupCard, { backgroundColor: theme.card }]}>
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      updatePrefs({ mixWithOthers: !prefs.mixWithOthers });
                    }}
                    style={styles.setupRow}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="body" weight="bold" color="#f4f4f5">
                        Mix with other apps
                      </AppText>
                      <AppText variant="caption" color="#71717a">
                        Play underneath music or podcasts
                      </AppText>
                    </View>
                    <View
                      style={[
                        styles.toggleTrack,
                        {
                          backgroundColor: prefs.mixWithOthers
                            ? `${activeAccent}35`
                            : 'rgba(255,255,255,0.08)',
                          borderColor: prefs.mixWithOthers
                            ? `${activeAccent}88`
                            : 'rgba(255,255,255,0.12)',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.toggleThumb,
                          {
                            backgroundColor: prefs.mixWithOthers ? activeAccent : '#71717a',
                            transform: [{ translateX: prefs.mixWithOthers ? 18 : 0 }],
                          },
                        ]}
                      />
                    </View>
                  </Pressable>

                  {Platform.OS === 'android' && (
                    <>
                      <View style={styles.cardDivider} />
                      <View style={styles.setupRow}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <AppText variant="body" weight="bold" color="#f4f4f5">
                            Notifications
                          </AppText>
                          <AppText variant="caption" color="#71717a">
                            Lock-screen playback & timer alerts
                          </AppText>
                        </View>
                        <Pressable
                          onPress={requestAndroidNotifications}
                          disabled={notifGranted}
                          style={[
                            styles.permChip,
                            {
                              backgroundColor: notifGranted
                                ? 'rgba(52,211,153,0.16)'
                                : `${activeAccent}22`,
                              borderColor: notifGranted
                                ? 'rgba(52,211,153,0.4)'
                                : `${activeAccent}66`,
                            },
                          ]}
                        >
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={notifGranted ? '#34d399' : activeAccent}
                          >
                            {notifGranted ? 'Allowed' : 'Allow'}
                          </AppText>
                        </Pressable>
                      </View>
                    </>
                  )}
                </View>

                <View style={[styles.bentoCardStatic, { backgroundColor: theme.card }]}>
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      setLegalModal('privacy');
                    }}
                    style={styles.legalLinkRow}
                  >
                    <View style={[styles.iconBadge, { backgroundColor: `${theme.accent}1A` }]}>
                      <FileText size={16} color={theme.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText variant="body" weight="bold" color="#f4f4f5">
                        Privacy Policy
                      </AppText>
                      <AppText variant="caption" color="#71717a">
                        100% offline, zero data collection
                      </AppText>
                    </View>
                    <ChevronRight size={16} color="#71717a" />
                  </Pressable>

                  <View style={styles.cardDivider} />

                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      setLegalModal('terms');
                    }}
                    style={styles.legalLinkRow}
                  >
                    <View style={[styles.iconBadge, { backgroundColor: `${theme.accent}1A` }]}>
                      <FileText size={16} color={theme.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText variant="body" weight="bold" color="#f4f4f5">
                        Terms & Conditions
                      </AppText>
                      <AppText variant="caption" color="#71717a">
                        Safe listening & offline use
                      </AppText>
                    </View>
                    <ChevronRight size={16} color="#71717a" />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => {
                    haptics.tick();
                    setAcceptedLegal((v) => !v);
                  }}
                  style={[
                    styles.bentoCardStatic,
                    styles.rowCard,
                    {
                      backgroundColor: acceptedLegal ? `${theme.accent}16` : theme.card,
                      borderColor: acceptedLegal ? `${theme.accent}66` : 'rgba(255,255,255,0.08)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkBox,
                      acceptedLegal && {
                        backgroundColor: theme.accent,
                        borderColor: theme.accent,
                      },
                    ]}
                  >
                    {acceptedLegal && <Check size={14} color="#06070b" strokeWidth={3} />}
                  </View>
                  <AppText variant="caption" color="#e4e4e7" style={{ flex: 1, lineHeight: 18 }}>
                    I have read and agree to the Privacy Policy and Terms & Conditions.
                  </AppText>
                </Pressable>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      )}

      {/* Bottom Floating Navigation */}
      <View style={styles.footer}>
        {step > 0 && (
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: theme.card },
              pressed && { transform: [{ scale: 0.93 }] },
            ]}
            accessibilityLabel="Previous step"
          >
            <ArrowLeft size={18} color="#e4e4e7" />
          </Pressable>
        )}

        <Pressable
          onPress={step === TOTAL_STEPS - 1 ? handleFinish : handleNext}
          disabled={!canContinue}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: canContinue ? activeAccent : 'rgba(255,255,255,0.08)',
            },
            pressed && canContinue && { transform: [{ scale: 0.97 }] },
          ]}
        >
          <AppText
            variant="body"
            weight="extraBold"
            color={canContinue ? '#0D0D0F' : '#71717a'}
            style={styles.primaryBtnText}
          >
            {step === 0 ? 'Get Started' : step === TOTAL_STEPS - 1 ? 'Enter Nebula' : 'Next'}
          </AppText>
          <ArrowRight size={17} color={canContinue ? '#0D0D0F' : '#71717a'} />
        </Pressable>
      </View>

      {/* Privacy Policy / Terms Modal */}
      <Modal
        visible={legalModal !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setLegalModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <AppText variant="h2" color="#ffffff">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </AppText>
              <Pressable onPress={() => setLegalModal(null)} style={styles.modalCloseBtn}>
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <AppText variant="body" color="#cbd5e1" style={styles.legalBody}>
                {legalModal === 'privacy' ? PRIVACY_POLICY_TEXT : TERMS_TEXT}
              </AppText>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  ambientGlow: {
    position: 'absolute',
    top: -140,
    alignSelf: 'center',
    width: 420,
    height: 420,
    borderRadius: 210,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(120px)' } as object) : {}),
  },
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 10,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    zIndex: 2,
  },
  progressTrackRow: {
    flexDirection: 'row',
    gap: 6,
  },
  progressSegment: {
    height: 4,
    borderRadius: 99,
  },

  // Step 0 Layout: Copy Top + Squircle-Clipped Endless Slanted Mixer Cards Bottom
  stepZeroLayout: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  introHeader: {
    paddingHorizontal: 24,
    paddingTop: 10,
    gap: 8,
  },
  introEyebrow: {
    letterSpacing: 2,
  },
  introHeadline: {
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.5,
  },
  introSub: {
    lineHeight: 21,
  },

  // Squircle Frame + Endless Slanted Marquee
  squircleOuter: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  squircleFrame: {
    flex: 1,
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    borderTopWidth: 1.5,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  slantBoard: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    left: -24,
    right: -24,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: CARD_GAP,
    transform: [{ rotate: '-4deg' }],
  },
  slantCol: {
    alignItems: 'center',
  },

  // 1:1 MixerScreen BentoSoundTile Styles
  bentoCard: {
    borderRadius: 24,
    padding: 15,
    borderWidth: 1,
    gap: 14,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  bentoTapArea: {
    gap: 12,
  },
  bentoGlowFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circularIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(250,204,21,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.28)',
  },
  lockCap: {
    fontSize: 9,
    letterSpacing: 0.8,
  },
  lockedBar: {
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(250,204,21,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  bentoPctCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bentoPct: {
    fontSize: 13,
  },

  // Steps 1, 2 & 3
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 24,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stage: {
    width: '100%',
  },
  sectionStack: {
    gap: 20,
  },
  editorialHeader: {
    gap: 6,
  },
  stepTitle: {
    fontSize: 32,
    letterSpacing: -1,
  },
  block: {
    gap: 10,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  swatchItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 18,
    borderWidth: 1.5,
    gap: 8,
  },
  swatchCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vibeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  vibeCard: {
    width: '48.2%',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.25,
    gap: 14,
    justifyContent: 'space-between',
  },
  vibeTop: {
    gap: 2,
  },
  vibeSpectrum: {
    flexDirection: 'row',
    height: 5,
    borderRadius: 99,
    overflow: 'hidden',
    gap: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  vibeSeg: {
    height: '100%',
    borderRadius: 99,
  },

  // Step 2: Free AOD Options
  aodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  aodStyleCard: {
    width: '48.2%',
    borderRadius: 20,
    padding: 9,
    borderWidth: 1.25,
    gap: 8,
  },
  specStage: {
    height: 68,
    borderRadius: 13,
    backgroundColor: '#050507',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  specCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specCenter: {
    alignItems: 'center',
    gap: 4,
  },
  specInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  specHairlineTrack: {
    width: 36,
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
    gap: 7,
  },
  specRail: {
    width: 2.5,
    height: 30,
    borderRadius: 99,
  },
  specCursor: {
    width: 3.5,
    height: 16,
    borderRadius: 1,
  },
  specSerifRule: {
    width: 28,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  aodPillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  aodFontTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1.25,
    gap: 3,
  },
  aodDimPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.25,
  },

  setupCard: {
    borderRadius: 24,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  setupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  cardDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  toggleTrack: {
    width: 46,
    height: 28,
    borderRadius: 99,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 99,
  },
  permChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  bentoCardStatic: {
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 14,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    zIndex: 2,
  },
  backBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15,
  },

  // Legal Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '78%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalBody: {
    lineHeight: 21,
    paddingBottom: 24,
  },
});