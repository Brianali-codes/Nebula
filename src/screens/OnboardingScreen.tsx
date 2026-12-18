import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  ChevronRight,
  FileText,
  Headphones,
  Palette,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react-native';
import { TRACKS } from '../audio/mixerEngine';
import {
  BUILT_IN_PRESETS,
  FONTS,
  getGreeting,
  THEMES,
  type ThemePalette,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { NebulaLogo } from '../components/NebulaLogo';
import { AppText } from '../components/AppText';
import { haptics } from '../utils/haptics';

const TOTAL_STEPS = 4;

const PRIVACY_POLICY_TEXT = `Last updated: December 2026

1. 100% Local & Offline
Nebula runs entirely on your device. We do not collect, transmit, store, or sell any personal data, usage analytics, crash telemetry, or audio recordings.

2. Local Storage
Your display name, theme preference, custom sound mixes, insights, and timer settings are stored strictly on your device via local storage. Uninstalling the app permanently deletes this data.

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

export function OnboardingScreen() {
  const { prefs, theme, dominantAccent, updatePrefs, applyMix } = useMixer();

  const [step, setStep] = useState(0);
  const [nameDraft, setNameDraft] = useState(prefs.name);
  const [notifGranted, setNotifGranted] = useState(Platform.OS !== 'android');
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  // Single top-right pulsing orb + hero logo halo
  const orbPulseAnim = useRef(new Animated.Value(0)).current;
  const heroPulseAnim = useRef(new Animated.Value(0)).current;

  // Smooth step entrance animation
  const stepFade = useRef(new Animated.Value(1)).current;
  const stepSlide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';

    const orbLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbPulseAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(orbPulseAnim, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    const heroLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(heroPulseAnim, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(heroPulseAnim, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    orbLoop.start();
    heroLoop.start();

    return () => {
      orbLoop.stop();
      heroLoop.stop();
    };
  }, [orbPulseAnim, heroPulseAnim]);

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    stepFade.setValue(0);
    stepSlide.setValue(14);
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
    haptics.light();
    if (Platform.OS !== 'android') {
      setNotifGranted(true);
      return;
    }
    try {
      if (Number(Platform.Version) >= 33) {
        const res = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        setNotifGranted(res === PermissionsAndroid.RESULTS.GRANTED);
      } else {
        setNotifGranted(true);
      }
    } catch {
      setNotifGranted(false);
    }
  };

  const handleNext = async () => {
    haptics.light();
    if (step === 1 && nameDraft.trim() !== prefs.name) {
      await updatePrefs({ name: nameDraft.trim() });
    }
    if (step < TOTAL_STEPS - 1) {
      setStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    haptics.tick();
    if (step > 0) setStep((s) => s - 1);
  };

  const handleFinish = async () => {
    if (!acceptedLegal) return;
    haptics.medium();
    await updatePrefs({
      name: nameDraft.trim(),
      hasOnboarded: true,
    });
  };

  const canContinue = step < TOTAL_STEPS - 1 ? true : acceptedLegal;
  const orbColor = step === 2 ? dominantAccent : theme.accent;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      {/* Single Pulsing Top-Right Ambient Orb */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.topRightOrb,
          {
            backgroundColor: orbColor,
            opacity: orbPulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.11, 0.24],
            }),
            transform: [
              {
                scale: orbPulseAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.94, 1.14],
                }),
              },
            ],
          },
        ]}
      />

      {/* Top Progress Bar */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <AppText variant="eyebrow" color="#71717a" style={styles.eyebrow}>
            NEBULA SETUP
          </AppText>
          <View style={[styles.stepPill, { backgroundColor: theme.card }]}>
            <AppText variant="numeric" color={theme.accent} style={styles.stepPillText}>
              {step + 1} / {TOTAL_STEPS}
            </AppText>
          </View>
        </View>

        <View style={styles.stepDots}>
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <View
                key={idx}
                style={[
                  styles.stepBar,
                  {
                    backgroundColor:
                      active || done ? theme.accent : 'rgba(255,255,255,0.1)',
                    opacity: done ? 0.65 : 1,
                    flex: active ? 2.2 : 1,
                  },
                ]}
              />
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={[
            styles.stepBlock,
            {
              opacity: stepFade,
              transform: [{ translateY: stepSlide }],
            },
          ]}
        >
          {/* STEP 0: WELCOME */}
          {step === 0 && (
            <>
              <View style={styles.heroCenter}>
                <View style={styles.heroOrbWrap}>
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.heroHalo,
                      {
                        backgroundColor: theme.accent,
                        opacity: heroPulseAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.16, 0.34],
                        }),
                        transform: [
                          {
                            scale: heroPulseAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.96, 1.14],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.heroOrbCore,
                      {
                        backgroundColor: theme.card,
                        borderColor: `${theme.accent}55`,
                      },
                    ]}
                  >
                    <NebulaLogo size={54} primary={theme.accent} secondary="#38bdf8" />
                  </View>
                </View>

                <View style={styles.heroTitleGroup}>
                  <View style={[styles.badgePill, { backgroundColor: `${theme.accent}1C` }]}>
                    <Sparkles size={11} color={theme.accent} />
                    <AppText variant="eyebrow" color={theme.accent} style={styles.badgeText}>
                      AMBIENT FOCUS STUDIO
                    </AppText>
                  </View>
                  <AppText variant="h1" color="#ffffff" style={styles.centerText}>
                    Welcome to Nebula
                  </AppText>
                  <AppText
                    variant="body"
                    color="#a1a1aa"
                    style={[styles.subtitle, styles.centerText]}
                  >
                    Layer rain, thunder, brown noise, and lo-fi textures into your ideal
                    soundscape—completely offline.
                  </AppText>
                </View>
              </View>

              <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
                <View style={styles.featureRow}>
                  <View style={[styles.iconBadge, { backgroundColor: `${theme.accent}1A` }]}>
                    <Headphones size={17} color={theme.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="h3" color="#f4f4f5">
                      Gapless 8-Track Mixing
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa">
                      Blend bundled audio layers with smooth crossfades, even under other apps.
                    </AppText>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.featureRow}>
                  <View style={[styles.iconBadge, { backgroundColor: 'rgba(167,139,250,0.16)' }]}>
                    <BarChart3 size={17} color="#a78bfa" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="h3" color="#f4f4f5">
                      Focus, Sleep & Insights
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa">
                      Built-in Pomodoro dial, sleep fade-out timer, streaks, and sleep check-ins.
                    </AppText>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.featureRow}>
                  <View style={[styles.iconBadge, { backgroundColor: 'rgba(52,211,153,0.16)' }]}>
                    <ShieldCheck size={17} color="#34d399" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="h3" color="#f4f4f5">
                      100% Local & Private
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa">
                      No accounts, no ads, no tracking—everything stays on your device.
                    </AppText>
                  </View>
                </View>
              </View>
            </>
          )}

          {/* STEP 1: PERSONALIZE NAME & THEME */}
          {step === 1 && (
            <>
              <View style={styles.titleGroup}>
                <View style={styles.eyebrowRow}>
                  <Palette size={14} color={theme.accent} />
                  <AppText variant="eyebrow" color={theme.accent}>
                    PERSONALIZE
                  </AppText>
                </View>
                <AppText variant="h1" color="#ffffff">
                  Make it yours
                </AppText>
                <AppText variant="body" color="#a1a1aa" style={styles.subtitle}>
                  Add an optional name for your greeting and choose your dark atmosphere.
                </AppText>
              </View>

              <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
                <View style={styles.cardHeaderRow}>
                  <AppText variant="eyebrow" color="#71717a">
                    DISPLAY NAME (OPTIONAL)
                  </AppText>
                  <View style={[styles.previewPill, { backgroundColor: `${theme.accent}1A` }]}>
                    <AppText variant="caption" weight="semiBold" color={theme.accent}>
                      {getGreeting()}
                      {nameDraft.trim() ? `, ${nameDraft.trim()}` : ''}
                    </AppText>
                  </View>
                </View>

                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="e.g. Alex"
                  placeholderTextColor="#52525b"
                  style={styles.input}
                  returnKeyType="done"
                />
              </View>

              <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
                <AppText variant="eyebrow" color="#71717a">
                  ATMOSPHERE THEME
                </AppText>
                <View style={styles.themeGrid}>
                  {(Object.values(THEMES) as ThemePalette[])
                    .filter((t) => !t.supporterOnly)
                    .map((t) => {
                      const selected = t.id === prefs.theme;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => {
                            haptics.tick();
                            updatePrefs({ theme: t.id });
                          }}
                          style={({ pressed }) => [
                            styles.themeCard,
                            {
                              backgroundColor: t.bg,
                              borderColor: selected ? t.accent : 'rgba(255,255,255,0.08)',
                            },
                            pressed && { transform: [{ scale: 0.97 }] },
                          ]}
                        >
                          <View style={[styles.themeMiniSurface, { backgroundColor: t.card }]}>
                            <View
                              style={[
                                styles.themeMiniBar,
                                { backgroundColor: t.accent, width: '68%' },
                              ]}
                            />
                            <View
                              style={[
                                styles.themeMiniBar,
                                { backgroundColor: 'rgba(255,255,255,0.16)', width: '42%' },
                              ]}
                            />
                          </View>
                          <View style={styles.themeFooter}>
                            <View style={[styles.themeDot, { backgroundColor: t.accent }]} />
                            <AppText
                              variant="caption"
                              weight="bold"
                              color={selected ? '#ffffff' : '#94a3b8'}
                              style={{ flex: 1 }}
                            >
                              {t.label}
                            </AppText>
                            {selected && <Check size={12} color={t.accent} strokeWidth={2.8} />}
                          </View>
                        </Pressable>
                      );
                    })}
                </View>
              </View>
            </>
          )}

          {/* STEP 2: STARTUP SCENE & PERMISSIONS */}
          {step === 2 && (
            <>
              <View style={styles.titleGroup}>
                <View style={styles.eyebrowRow}>
                  <Sparkles size={14} color={theme.accent} />
                  <AppText variant="eyebrow" color={theme.accent}>
                    AUDIO & PERMISSIONS
                  </AppText>
                </View>
                <AppText variant="h1" color="#ffffff">
                  Set your starting vibe
                </AppText>
                <AppText variant="body" color="#a1a1aa" style={styles.subtitle}>
                  Choose what loads on startup and configure optional Android playback controls.
                </AppText>
              </View>

              {/* Startup Scene Picker */}
              <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
                <AppText variant="eyebrow" color="#71717a">
                  DEFAULT STARTUP SCENE
                </AppText>
                <View style={styles.sceneGrid}>
                  {BUILT_IN_PRESETS.slice(0, 6).map((preset) => {
                    const selected = prefs.startupPresetId === preset.id;
                    const dots = TRACKS.filter((t) => (preset.mix[t.id] ?? 0) > 0.05).slice(0, 3);
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => {
                          haptics.tick();
                          updatePrefs({ startupPresetId: preset.id });
                          applyMix(preset.mix);
                        }}
                        style={({ pressed }) => [
                          styles.sceneChip,
                          selected && {
                            backgroundColor: `${theme.accent}20`,
                            borderColor: `${theme.accent}66`,
                          },
                          pressed && { transform: [{ scale: 0.97 }] },
                        ]}
                      >
                        <View style={styles.dotRow}>
                          {dots.map((d) => (
                            <View
                              key={d.id}
                              style={[styles.miniDot, { backgroundColor: d.accent }]}
                            />
                          ))}
                        </View>
                        <AppText
                          variant="caption"
                          weight="semiBold"
                          color={selected ? '#ffffff' : '#cbd5e1'}
                        >
                          {preset.name}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Mix with other apps */}
              <Pressable
                onPress={() => {
                  haptics.tick();
                  updatePrefs({ mixWithOthers: !prefs.mixWithOthers });
                }}
                style={[
                  styles.bentoCard,
                  styles.rowCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: prefs.mixWithOthers
                      ? `${theme.accent}55`
                      : 'rgba(255,255,255,0.08)',
                  },
                ]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText variant="h3" color="#f4f4f5">
                    Mix with other apps
                  </AppText>
                  <AppText variant="caption" color="#a1a1aa">
                    Play ambient layers underneath Spotify, YouTube, or podcasts.
                  </AppText>
                </View>
                <View
                  style={[
                    styles.checkCircle,
                    prefs.mixWithOthers && {
                      backgroundColor: theme.accent,
                      borderColor: theme.accent,
                    },
                  ]}
                >
                  {prefs.mixWithOthers && <Check size={14} color="#06070b" strokeWidth={3} />}
                </View>
              </Pressable>

              {/* Android Notifications Permission */}
              <View style={[styles.bentoCard, styles.rowCard, { backgroundColor: theme.card }]}>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.eyebrowRow}>
                    <Bell size={13} color={theme.accent} />
                    <AppText variant="h3" color="#f4f4f5">
                      Media & Timer Alerts
                    </AppText>
                  </View>
                  <AppText variant="caption" color="#a1a1aa">
                    Optional on Android 13+ for lock-screen play/pause controls.
                  </AppText>
                </View>
                <Pressable
                  onPress={requestAndroidNotifications}
                  disabled={notifGranted}
                  style={[
                    styles.permBtn,
                    {
                      backgroundColor: notifGranted
                        ? 'rgba(52,211,153,0.16)'
                        : `${theme.accent}22`,
                      borderColor: notifGranted
                        ? 'rgba(52,211,153,0.4)'
                        : `${theme.accent}66`,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    weight="bold"
                    color={notifGranted ? '#34d399' : theme.accent}
                  >
                    {notifGranted ? 'Allowed' : 'Allow'}
                  </AppText>
                </Pressable>
              </View>
            </>
          )}

          {/* STEP 3: PRIVACY POLICY & TERMS */}
          {step === 3 && (
            <>
              <View style={styles.titleGroup}>
                <View style={styles.eyebrowRow}>
                  <ShieldCheck size={14} color="#34d399" />
                  <AppText variant="eyebrow" color="#34d399">
                    PRIVACY & TERMS
                  </AppText>
                </View>
                <AppText variant="h1" color="#ffffff">
                  Built for peace of mind
                </AppText>
                <AppText variant="body" color="#a1a1aa" style={styles.subtitle}>
                  Review our local-first privacy commitment and terms before entering your studio.
                </AppText>
              </View>

              <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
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

                <View style={styles.divider} />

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

              {/* Agreement Checkbox */}
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setAcceptedLegal((v) => !v);
                }}
                style={[
                  styles.bentoCard,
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
            </>
          )}
        </Animated.View>
      </ScrollView>

      {/* Bottom Navigation Footer */}
      <View style={styles.footer}>
        {step > 0 ? (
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
        ) : null}

        <Pressable
          onPress={step === TOTAL_STEPS - 1 ? handleFinish : handleNext}
          disabled={!canContinue}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: canContinue ? theme.accent : 'rgba(255,255,255,0.09)',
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
            {step === TOTAL_STEPS - 1 ? 'Enter Nebula' : 'Continue'}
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
  topRightOrb: {
    position: 'absolute',
    top: -120,
    right: -110,
    width: 380,
    height: 380,
    borderRadius: 190,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(110px)' } as object) : {}),
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 10,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    letterSpacing: 1.5,
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  stepPillText: {
    fontSize: 11,
  },
  stepDots: { flexDirection: 'row', gap: 6 },
  stepBar: { height: 4, borderRadius: 99 },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 32,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  stepBlock: { gap: 18 },

  // Hero Orb (Step 0)
  heroCenter: {
    alignItems: 'center',
    gap: 18,
    paddingTop: 8,
  },
  heroOrbWrap: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroHalo: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
  },
  heroOrbCore: {
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 10,
  },
  heroTitleGroup: {
    alignItems: 'center',
    gap: 8,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
  },
  badgeText: {
    fontSize: 10,
    letterSpacing: 1.1,
  },
  centerText: {
    textAlign: 'center',
  },

  titleGroup: { gap: 8 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  subtitle: { lineHeight: 20 },
  bentoCard: {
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
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.07)' },
  input: {
    height: 48,
    borderRadius: 15,
    paddingHorizontal: 14,
    color: '#ffffff',
    fontSize: 14,
    fontFamily: FONTS.medium,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeCard: {
    width: '48.2%',
    borderRadius: 18,
    padding: 10,
    borderWidth: 1.5,
    gap: 8,
  },
  themeMiniSurface: {
    borderRadius: 11,
    padding: 8,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  themeMiniBar: { height: 5, borderRadius: 99 },
  themeFooter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  themeDot: { width: 8, height: 8, borderRadius: 99 },
  sceneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sceneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  dotRow: { flexDirection: 'row', gap: 3 },
  miniDot: { width: 6, height: 6, borderRadius: 99 },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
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
  permBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  legalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 16,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  backBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 1,
    height: 52,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14,
  },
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