import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  Check,
  ChevronRight,
  Coffee,
  Copy,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Heart,
  KeyRound,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react-native';
import { TRACKS } from '../audio/mixerEngine';
import {
  DEFAULT_PREFS,
  FONTS,
  THEMES,
  validateSupporterCode,
  type BreakBehavior,
  type SupporterTier,
  type ThemePalette,
} from '../constants/mixerData';
import { POMO_PRESETS, useMixer } from '../context/MixerContext';
import { AppText } from '../components/AppText';
import { haptics } from '../utils/haptics';

const SUPPORT_URL = 'https://ko-fi.com/brianalicodes';

const TIP_TIERS: {
  id: SupporterTier;
  price: string;
  label: string;
  sub: string;
}[] = [
  { id: 'espresso', price: '$2', label: 'Espresso', sub: 'Quick boost' },
  { id: 'latte', price: '$5', label: 'Latte', sub: 'Most popular' },
  { id: 'studio', price: '$10', label: 'Studio Fuel', sub: 'New sounds' },
];

const BREAK_OPTIONS: { id: BreakBehavior; label: string }[] = [
  { id: 'duck', label: 'Duck 25%' },
  { id: 'pause', label: 'Pause' },
  { id: 'keep', label: 'Keep Full' },
];

const VOLUME_PRESETS = [0.5, 0.7, 0.85, 1];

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

function StudioToggle({
  value,
  accent,
  onToggle,
}: {
  value: boolean;
  accent: string;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[
        styles.toggleTrack,
        {
          backgroundColor: value ? `${accent}35` : 'rgba(255,255,255,0.07)',
          borderColor: value ? `${accent}88` : 'rgba(255,255,255,0.1)',
        },
      ]}
    >
      <View
        style={[
          styles.toggleThumb,
          {
            backgroundColor: value ? accent : '#64748b',
            transform: [{ translateX: value ? 18 : 0 }],
          },
        ]}
      />
    </Pressable>
  );
}

export function SettingsScreen() {
  const {
    isPlaying,
    masterVol,
    prefs,
    theme,
    dominantAccent,
    allPresets,
    customPresets,
    pomoPreset,
    insights,
    selectPomoPreset,
    setMasterVolume,
    updatePrefs,
    exportPresetsJson,
    importPresetsJson,
    resetInsights,
  } = useMixer();

  const [nameDraft, setNameDraft] = useState(prefs.name);
  const [nameSaved, setNameSaved] = useState(false);
  const [notifGranted, setNotifGranted] = useState(Platform.OS !== 'android');
  const [selectedTip, setSelectedTip] = useState<SupporterTier>('latte');

  // Supporter Code state
  const [codeDraft, setCodeDraft] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  // Modals
  const [themeGalleryOpen, setThemeGalleryOpen] = useState(false);
  const [sceneModalOpen, setSceneModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  // Backup vault state
  const [backupText, setBackupText] = useState('');
  const [backupStatus, setBackupStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  // Toast banner for actions
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(prefs.name);
  }, [prefs.name]);

  // Single pulsing top-right orb (matches Mixer & Onboarding)
  const orbPulseAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbPulseAnim, {
          toValue: 1,
          duration: isPlaying ? 3000 : 4200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(orbPulseAnim, {
          toValue: 0,
          duration: isPlaying ? 3000 : 4200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPlaying, orbPulseAnim]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const isSupporter = Boolean(prefs.supporterTier);
  const activeTierObj = TIP_TIERS.find((t) => t.id === selectedTip) ?? TIP_TIERS[1];

  const asmrCount = useMemo(() => TRACKS.filter((t) => t.category === 'asmr').length, []);

  const standardThemes = useMemo(
    () => (Object.values(THEMES) as ThemePalette[]).filter((t) => !t.supporterOnly),
    []
  );
  const supporterThemes = useMemo(
    () => (Object.values(THEMES) as ThemePalette[]).filter((t) => t.supporterOnly),
    []
  );
  const activeSupporterTheme = supporterThemes.find((t) => t.id === prefs.theme) ?? null;

  const startupPreset = useMemo(
    () => allPresets.find((p) => p.id === prefs.startupPresetId) ?? allPresets[0],
    [allPresets, prefs.startupPresetId]
  );

  const saveName = async () => {
    haptics.light();
    await updatePrefs({ name: nameDraft.trim() });
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1600);
  };

  const handleOpenTipPage = async () => {
    haptics.light();
    try {
      const supported = await Linking.canOpenURL(SUPPORT_URL);
      if (supported) {
        await Linking.openURL(SUPPORT_URL);
        showToast('After tipping on Ko-fi, paste the Supporter Code from your thank-you message below.');
      } else {
        showToast('Could not open support link.');
      }
    } catch {
      showToast('Could not open support link.');
    }
  };

  const handleRedeemCode = async () => {
    const matchedTier = validateSupporterCode(codeDraft);
    if (!matchedTier) {
      haptics.tick();
      setCodeError('Invalid code. Check the thank-you message from your Ko-fi tip.');
      return;
    }

    haptics.medium();
    setCodeError(null);
    setCodeDraft('');
    await updatePrefs({ supporterTier: matchedTier });
    showToast(
      `Supporter unlocked! All ${supporterThemes.length} themes + ${asmrCount}-track ASMR Pack are now yours.`
    );
  };

  const handleShareApp = async () => {
    haptics.light();
    try {
      await Share.share({
        message:
          'Check out Nebula — an offline ambient soundscape mixer and focus timer with zero ads or tracking.',
      });
    } catch {}
  };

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
        const granted = res === PermissionsAndroid.RESULTS.GRANTED;
        setNotifGranted(granted);
        showToast(granted ? 'Notifications enabled.' : 'Notification permission denied.');
      } else {
        setNotifGranted(true);
        showToast('Notifications are enabled.');
      }
    } catch {
      setNotifGranted(false);
    }
  };

  const confirmResetDefaults = () => {
    const run = async () => {
      haptics.medium();
      await updatePrefs({
        ...DEFAULT_PREFS,
        name: prefs.name,
        hasOnboarded: true,
        supporterTier: prefs.supporterTier,
      });
      showToast('Preferences restored to defaults.');
    };

    if (Platform.OS === 'web') {
      run();
      return;
    }

    Alert.alert(
      'Reset Preferences?',
      'This restores theme, audio, and timer settings to defaults. Your custom scenes, supporter status, and insights stay intact.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: run },
      ]
    );
  };

  const confirmResetInsights = () => {
    const run = async () => {
      haptics.medium();
      await resetInsights();
      showToast('Insights and streak data cleared.');
    };

    if (Platform.OS === 'web') {
      run();
      return;
    }

    Alert.alert(
      'Clear Insights Data?',
      'This permanently clears your streak, listening history, and sleep ratings.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: run },
      ]
    );
  };

  const handleExport = () => {
    haptics.light();
    const json = exportPresetsJson();
    setBackupText(json);
    setBackupStatus({
      text: `Exported ${customPresets.length} custom scene(s).`,
      ok: true,
    });
  };

  const handleCopyWeb = async () => {
    if (!backupText.trim()) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(backupText);
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 1800);
      } catch {}
    }
  };

  const handleImport = async () => {
    haptics.light();
    const result = await importPresetsJson(backupText);
    setBackupStatus({ text: result.message, ok: result.ok });
    if (result.ok) setBackupText('');
  };

  const nameChanged = nameDraft.trim() !== prefs.name;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      {/* Single Pulsing Top-Right Ambient Orb */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.topRightOrb,
          {
            backgroundColor: dominantAccent,
            opacity: orbPulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.1, 0.22],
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

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Standard Settings Header + Optional Supporter Badge */}
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <AppText variant="h1" color="#ffffff">
              Settings
            </AppText>
          </View>

          {isSupporter && (
            <View style={styles.supporterBadge}>
              <Crown size={13} color="#FACC15" />
              <AppText variant="caption" weight="bold" color="#FACC15">
                Supporter
              </AppText>
            </View>
          )}
        </View>

        {toast && (
          <View
            style={[
              styles.toastBanner,
              {
                backgroundColor: `${dominantAccent}1E`,
                borderColor: `${dominantAccent}55`,
              },
            ]}
          >
            <Check size={14} color={dominantAccent} />
            <AppText variant="caption" weight="semiBold" color="#ffffff" style={{ flex: 1 }}>
              {toast}
            </AppText>
          </View>
        )}

        {/* SECTION 1: APPEARANCE & PROFILE */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionLabelRow}>
            <Palette size={13} color={theme.accent} />
            <AppText variant="eyebrow" color="#71717a">
              APPEARANCE & PROFILE
            </AppText>
          </View>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            {/* Display Name */}
            <View style={styles.fieldGroup}>
              <View style={styles.inlineLabel}>
                <User size={13} color="#a1a1aa" />
                <AppText variant="caption" weight="semiBold" color="#d4d4d8">
                  Greeting Name (Optional)
                </AppText>
              </View>
              <View style={styles.inputRow}>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Enter your name..."
                  placeholderTextColor="#52525b"
                  style={styles.input}
                  returnKeyType="done"
                  onSubmitEditing={saveName}
                />
                <Pressable
                  onPress={saveName}
                  style={[
                    styles.saveBtn,
                    {
                      backgroundColor: nameSaved
                        ? '#34d399'
                        : nameChanged
                        ? theme.accent
                        : 'rgba(255,255,255,0.08)',
                    },
                  ]}
                >
                  <Check
                    size={15}
                    color={nameSaved || nameChanged ? '#0D0D0F' : '#a1a1aa'}
                    strokeWidth={2.5}
                  />
                  <AppText
                    variant="caption"
                    weight="bold"
                    color={nameSaved || nameChanged ? '#0D0D0F' : '#d4d4d8'}
                  >
                    {nameSaved ? 'Saved' : 'Save'}
                  </AppText>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Free Standard Themes */}
            <View style={styles.fieldGroup}>
              <AppText variant="caption" weight="semiBold" color="#d4d4d8">
                Color Theme
              </AppText>
              <View style={styles.themeGrid}>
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
                        styles.themePill,
                        {
                          backgroundColor: t.bg,
                          borderColor: selected ? t.accent : 'rgba(255,255,255,0.08)',
                        },
                        pressed && { transform: [{ scale: 0.97 }] },
                      ]}
                    >
                      <View style={[styles.themeDot, { backgroundColor: t.accent }]} />
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                        style={{ flex: 1 }}
                        numberOfLines={1}
                      >
                        {t.label}
                      </AppText>
                      {selected && <Check size={13} color={t.accent} strokeWidth={2.8} />}
                    </Pressable>
                  );
                })}
              </View>

              {/* Supporter Theme Collection Trigger (11 Themes) */}
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setThemeGalleryOpen(true);
                }}
                style={({ pressed }) => [
                  styles.collectionTrigger,
                  {
                    backgroundColor: activeSupporterTheme
                      ? `${activeSupporterTheme.accent}14`
                      : 'rgba(255,255,255,0.03)',
                    borderColor: activeSupporterTheme
                      ? `${activeSupporterTheme.accent}66`
                      : isSupporter
                      ? 'rgba(250,204,21,0.34)'
                      : 'rgba(255,255,255,0.09)',
                  },
                  pressed && { transform: [{ scale: 0.98 }] },
                ]}
              >
                <View style={styles.collectionLeft}>
                  <View
                    style={[
                      styles.iconBox,
                      {
                        backgroundColor: isSupporter
                          ? 'rgba(250,204,21,0.16)'
                          : 'rgba(255,255,255,0.06)',
                      },
                    ]}
                  >
                    {isSupporter ? (
                      <Crown size={15} color="#FACC15" />
                    ) : (
                      <Lock size={14} color="#a1a1aa" />
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="body" weight="bold" color="#ffffff">
                      Supporter Collection ({supporterThemes.length})
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa" numberOfLines={1}>
                      {activeSupporterTheme
                        ? `Active: ${activeSupporterTheme.label}`
                        : isSupporter
                        ? 'All 11 exclusive palettes unlocked'
                        : 'Preview 11 exclusive dark palettes'}
                    </AppText>
                  </View>
                </View>

                <View style={styles.collectionRight}>
                  <View style={styles.swatchStack}>
                    {supporterThemes.slice(0, 5).map((st) => (
                      <View
                        key={st.id}
                        style={[styles.swatchMini, { backgroundColor: st.accent }]}
                      />
                    ))}
                  </View>
                  <ChevronRight size={16} color="#71717a" />
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        {/* SECTION 2: AUDIO & PLAYBACK */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionLabelRow}>
            <Headphones size={13} color={dominantAccent} />
            <AppText variant="eyebrow" color="#71717a">
              AUDIO & PLAYBACK
            </AppText>
          </View>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <View style={styles.rowItem}>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Mix with other apps
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  Play ambient layers underneath music, videos, or podcasts.
                </AppText>
              </View>
              <StudioToggle
                value={prefs.mixWithOthers}
                accent={dominantAccent}
                onToggle={() => {
                  haptics.tick();
                  updatePrefs({ mixWithOthers: !prefs.mixWithOthers });
                }}
              />
            </View>

            <View style={styles.divider} />

            {/* Master Volume Quick Calibration */}
            <View style={styles.fieldGroup}>
              <View style={styles.rowBetween}>
                <View style={styles.inlineLabel}>
                  <Volume2 size={13} color="#a1a1aa" />
                  <AppText variant="body" weight="bold" color="#f4f4f5">
                    Master Volume
                  </AppText>
                </View>
                <AppText variant="numeric" color={dominantAccent}>
                  {Math.round(masterVol * 100)}%
                </AppText>
              </View>
              <View style={styles.segmentedRow}>
                {VOLUME_PRESETS.map((vol) => {
                  const selected = Math.abs(masterVol - vol) < 0.04;
                  return (
                    <Pressable
                      key={vol}
                      onPress={() => {
                        haptics.tick();
                        setMasterVolume(vol);
                      }}
                      style={[
                        styles.segmentChip,
                        selected && {
                          backgroundColor: `${dominantAccent}22`,
                          borderColor: `${dominantAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                      >
                        {Math.round(vol * 100)}%
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            {/* Startup Scene Picker Trigger */}
            <Pressable
              onPress={() => {
                haptics.tick();
                setSceneModalOpen(true);
              }}
              style={styles.navRow}
            >
              <View style={[styles.iconBox, { backgroundColor: `${dominantAccent}1A` }]}>
                <Sparkles size={15} color={dominantAccent} />
              </View>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Startup Scene
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {startupPreset?.name ?? 'Nebula Drift'}
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            {/* Android Notifications Permission */}
            {Platform.OS === 'android' && (
              <>
                <View style={styles.divider} />
                <View style={styles.navRow}>
                  <View style={[styles.iconBox, { backgroundColor: `${theme.accent}1A` }]}>
                    <Bell size={15} color={theme.accent} />
                  </View>
                  <View style={styles.rowText}>
                    <AppText variant="body" weight="bold" color="#f4f4f5">
                      Media & Timer Notifications
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa">
                      Lock-screen playback controls on Android 13+
                    </AppText>
                  </View>
                  <Pressable
                    onPress={requestAndroidNotifications}
                    disabled={notifGranted}
                    style={[
                      styles.permPill,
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
          </View>
        </View>

        {/* SECTION 3: TIMERS & FOCUS */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionLabelRow}>
            <Timer size={13} color="#34d399" />
            <AppText variant="eyebrow" color="#71717a">
              TIMERS & FOCUS
            </AppText>
          </View>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <View style={styles.fieldGroup}>
              <AppText variant="body" weight="bold" color="#f4f4f5">
                Focus Interval Cadence
              </AppText>
              <View style={styles.segmentedRow}>
                {POMO_PRESETS.map((preset) => {
                  const selected = pomoPreset.id === preset.id;
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => {
                        haptics.tick();
                        selectPomoPreset(preset);
                      }}
                      style={[
                        styles.segmentChip,
                        selected && {
                          backgroundColor: `${dominantAccent}22`,
                          borderColor: `${dominantAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                      >
                        {preset.workMin}/{preset.breakMin}m
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <AppText variant="body" weight="bold" color="#f4f4f5">
                Break Audio Behavior
              </AppText>
              <View style={styles.segmentedRow}>
                {BREAK_OPTIONS.map((opt) => {
                  const selected = prefs.breakBehavior === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        haptics.tick();
                        updatePrefs({ breakBehavior: opt.id });
                      }}
                      style={[
                        styles.segmentChip,
                        selected && {
                          backgroundColor: `${dominantAccent}22`,
                          borderColor: `${dominantAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                      >
                        {opt.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <View style={styles.inlineLabel}>
                <Moon size={13} color="#a78bfa" />
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Sleep Timer Fade-Out
                </AppText>
              </View>
              <View style={styles.segmentedRow}>
                {([5, 10, 30] as const).map((sec) => {
                  const selected = prefs.fadeOutSec === sec;
                  return (
                    <Pressable
                      key={sec}
                      onPress={() => {
                        haptics.tick();
                        updatePrefs({ fadeOutSec: sec });
                      }}
                      style={[
                        styles.segmentChip,
                        selected && {
                          backgroundColor: `${dominantAccent}22`,
                          borderColor: `${dominantAccent}66`,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                      >
                        {sec}s
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* SECTION 4: VOLUNTARY TIP JAR & CODE REDEMPTION */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionLabelRow}>
            <Heart size={13} color="#fb7185" />
            <AppText variant="eyebrow" color="#71717a">
              SUPPORT NEBULA
            </AppText>
          </View>

          <View
            style={[
              styles.bentoCard,
              {
                backgroundColor: theme.card,
                borderColor: isSupporter ? 'rgba(250,204,21,0.35)' : `${theme.accent}33`,
              },
            ]}
          >
            <View style={styles.supportHeroRow}>
              <View
                style={[
                  styles.supportIconBox,
                  {
                    backgroundColor: isSupporter
                      ? 'rgba(250,204,21,0.16)'
                      : `${theme.accent}1E`,
                  },
                ]}
              >
                {isSupporter ? (
                  <Crown size={20} color="#FACC15" />
                ) : (
                  <Coffee size={20} color={theme.accent} />
                )}
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <AppText variant="h3" color="#ffffff">
                  {isSupporter ? 'Thank You for Supporting!' : 'Keep Nebula Indie & Ad-Free'}
                </AppText>
                <AppText variant="caption" color="#a1a1aa" style={{ lineHeight: 17 }}>
                  {isSupporter
                    ? `All ${supporterThemes.length} exclusive themes, the ${asmrCount}-track ASMR Pack, and your Supporter badge are unlocked.`
                    : `Every core feature stays free. Leave a voluntary tip on Ko-fi to get a Supporter Code and unlock ${supporterThemes.length} exclusive themes + the ${asmrCount}-track ASMR Pack.`}
                </AppText>
              </View>
            </View>

            {/* 3-Tier Tip Selector */}
            <View style={styles.tierRow}>
              {TIP_TIERS.map((tier) => {
                const selected = selectedTip === tier.id;
                return (
                  <Pressable
                    key={tier.id}
                    onPress={() => {
                      haptics.tick();
                      setSelectedTip(tier.id);
                    }}
                    style={({ pressed }) => [
                      styles.tierCard,
                      selected && {
                        backgroundColor: `${theme.accent}1E`,
                        borderColor: theme.accent,
                      },
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                  >
                    <AppText
                      variant="h2"
                      weight="extraBold"
                      color={selected ? '#ffffff' : '#e4e4e7'}
                      style={{ fontSize: 20 }}
                    >
                      {tier.price}
                    </AppText>
                    <AppText
                      variant="caption"
                      weight="bold"
                      color={selected ? theme.accent : '#a1a1aa'}
                      numberOfLines={1}
                    >
                      {tier.label}
                    </AppText>
                    <AppText
                      variant="caption"
                      color="#71717a"
                      style={{ fontSize: 10 }}
                      numberOfLines={1}
                    >
                      {tier.sub}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {/* Primary Tip CTA */}
            <Pressable
              onPress={handleOpenTipPage}
              style={({ pressed }) => [
                styles.supportCtaBtn,
                { backgroundColor: theme.accent },
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
            >
              <Coffee size={16} color="#0D0D0F" strokeWidth={2.4} />
              <AppText variant="body" weight="extraBold" color="#0D0D0F">
                {isSupporter
                  ? `Leave Another ${activeTierObj.price} Tip`
                  : `Support on Ko-fi · ${activeTierObj.price}`}
              </AppText>
              <ExternalLink size={14} color="#0D0D0F" strokeWidth={2.4} />
            </Pressable>

            {/* Supporter Code Redemption Box */}
            {!isSupporter && (
              <>
                <View style={styles.divider} />
                <View style={styles.fieldGroup}>
                  <View style={styles.inlineLabel}>
                    <KeyRound size={13} color={theme.accent} />
                    <AppText variant="caption" weight="semiBold" color="#d4d4d8">
                      Have a Supporter Code?
                    </AppText>
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput
                      value={codeDraft}
                      onChangeText={(txt) => {
                        setCodeDraft(txt);
                        if (codeError) setCodeError(null);
                      }}
                      placeholder="Enter your Ko-fi supporter code"
                      placeholderTextColor="#52525b"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      style={styles.input}
                      returnKeyType="done"
                      onSubmitEditing={handleRedeemCode}
                    />
                    <Pressable
                      onPress={handleRedeemCode}
                      disabled={!codeDraft.trim()}
                      style={[
                        styles.saveBtn,
                        {
                          backgroundColor: codeDraft.trim()
                            ? '#FACC15'
                            : 'rgba(255,255,255,0.08)',
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="extraBold"
                        color={codeDraft.trim() ? '#0D0D0F' : '#71717a'}
                      >
                        Unlock
                      </AppText>
                    </Pressable>
                  </View>
                  {codeError && (
                    <AppText variant="caption" color="#fda4af" style={{ fontSize: 11 }}>
                      {codeError}
                    </AppText>
                  )}
                </View>
              </>
            )}

            <View style={styles.divider} />

            {/* Free Word-of-Mouth Share */}
            <Pressable onPress={handleShareApp} style={styles.navRow}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(251,113,133,0.14)' }]}>
                <Share2 size={15} color="#fb7185" />
              </View>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Share Nebula with a Friend
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  Free way to support an indie project
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>
          </View>
        </View>

        {/* SECTION 5: DATA & STORAGE */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionLabelRow}>
            <Database size={13} color="#38bdf8" />
            <AppText variant="eyebrow" color="#71717a">
              DATA & STORAGE
            </AppText>
          </View>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <Pressable
              onPress={() => {
                haptics.tick();
                setBackupStatus(null);
                setBackupModalOpen(true);
              }}
              style={styles.navRow}
            >
              <View style={[styles.iconBox, { backgroundColor: 'rgba(56,189,248,0.16)' }]}>
                <Download size={15} color="#38bdf8" />
              </View>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Backup & Restore Scenes
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {customPresets.length} custom scene{customPresets.length === 1 ? '' : 's'} · JSON
                  export/import
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={confirmResetInsights} style={styles.navRow}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(244,63,94,0.14)' }]}>
                <Trash2 size={15} color="#fb7185" />
              </View>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Clear Insights & Streak
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {insights.currentStreak}d streak · {insights.totalHoursListened}h listened
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={confirmResetDefaults} style={styles.navRow}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(255,255,255,0.07)' }]}>
                <RotateCcw size={15} color="#d4d4d8" />
              </View>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  Reset Default Preferences
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  Restore theme, fade-out, and audio defaults
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>
          </View>
        </View>

        {/* SECTION 6: ABOUT & LEGAL */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionLabelRow}>
            <ShieldCheck size={13} color="#34d399" />
            <AppText variant="eyebrow" color="#71717a">
              ABOUT & LEGAL
            </AppText>
          </View>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <Pressable
              onPress={() => {
                haptics.tick();
                setLegalModal('privacy');
              }}
              style={styles.navRow}
            >
              <View style={[styles.iconBox, { backgroundColor: 'rgba(52,211,153,0.14)' }]}>
                <FileText size={15} color="#34d399" />
              </View>
              <AppText variant="body" weight="bold" color="#f4f4f5" style={{ flex: 1 }}>
                Privacy Policy
              </AppText>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                haptics.tick();
                setLegalModal('terms');
              }}
              style={styles.navRow}
            >
              <View style={[styles.iconBox, { backgroundColor: 'rgba(52,211,153,0.14)' }]}>
                <FileText size={15} color="#34d399" />
              </View>
              <AppText variant="body" weight="bold" color="#f4f4f5" style={{ flex: 1 }}>
                Terms & Conditions
              </AppText>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                haptics.light();
                updatePrefs({ hasOnboarded: false });
              }}
              style={styles.navRow}
            >
              <View style={[styles.iconBox, { backgroundColor: `${theme.accent}1A` }]}>
                <Sparkles size={15} color={theme.accent} />
              </View>
              <AppText variant="body" weight="bold" color="#f4f4f5" style={{ flex: 1 }}>
                Replay Onboarding
              </AppText>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>
          </View>
        </View>

        <AppText variant="caption" color="#52525b" style={styles.footerVersion}>
          Nebula v1.0.0 · 100% Local & Offline ·{' '}
          {Platform.OS === 'web' ? 'WebAudio Engine' : 'Native Audio Engine'}
        </AppText>
      </ScrollView>

      {/* Supporter Theme Gallery Modal (11 Exclusive Themes) */}
      <Modal
        visible={themeGalleryOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setThemeGalleryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.inlineLabel}>
                <Crown size={18} color="#FACC15" />
                <AppText variant="h2" color="#ffffff">
                  Supporter Themes
                </AppText>
              </View>
              <Pressable
                onPress={() => setThemeGalleryOpen(false)}
                style={styles.modalCloseBtn}
              >
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>

            <AppText variant="caption" color="#a1a1aa" style={{ lineHeight: 18 }}>
              {isSupporter
                ? 'Tap any palette below to apply it instantly.'
                : 'Preview all 11 exclusive palettes. Leave a tip on Ko-fi and redeem your Supporter Code in Settings to unlock them.'}
            </AppText>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.galleryGrid}
            >
              {supporterThemes.map((t) => {
                const selected = t.id === prefs.theme;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      if (!isSupporter) {
                        haptics.tick();
                        setThemeGalleryOpen(false);
                        showToast('Redeem a Ko-fi Supporter Code below to unlock all 11 themes.');
                        return;
                      }
                      haptics.tick();
                      updatePrefs({ theme: t.id });
                    }}
                    style={({ pressed }) => [
                      styles.galleryCard,
                      {
                        backgroundColor: t.bg,
                        borderColor: selected ? t.accent : 'rgba(255,255,255,0.09)',
                        opacity: isSupporter ? 1 : 0.85,
                      },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <View style={[styles.galleryMiniSurface, { backgroundColor: t.card }]}>
                      <View
                        style={[
                          styles.galleryMiniBar,
                          { backgroundColor: t.accent, width: '68%' },
                        ]}
                      />
                      <View
                        style={[
                          styles.galleryMiniBar,
                          { backgroundColor: 'rgba(255,255,255,0.16)', width: '42%' },
                        ]}
                      />
                    </View>
                    <View style={styles.galleryFooter}>
                      <View style={[styles.themeDot, { backgroundColor: t.accent }]} />
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#d4d4d8'}
                        style={{ flex: 1 }}
                        numberOfLines={1}
                      >
                        {t.label}
                      </AppText>
                      {selected ? (
                        <Check size={13} color={t.accent} strokeWidth={2.8} />
                      ) : !isSupporter ? (
                        <Lock size={12} color="#71717a" />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Startup Scene Picker Modal */}
      <Modal
        visible={sceneModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setSceneModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <AppText variant="h2" color="#ffffff">
                Startup Scene
              </AppText>
              <Pressable onPress={() => setSceneModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalList}>
              {allPresets.map((preset) => {
                const selected = prefs.startupPresetId === preset.id;
                const dots = TRACKS.filter((t) => (preset.mix[t.id] ?? 0) > 0.05).slice(0, 4);
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => {
                      haptics.tick();
                      updatePrefs({ startupPresetId: preset.id });
                      setSceneModalOpen(false);
                    }}
                    style={[
                      styles.sceneOptionRow,
                      selected && {
                        backgroundColor: `${dominantAccent}1A`,
                        borderColor: `${dominantAccent}66`,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <AppText variant="body" weight="bold" color="#ffffff">
                        {preset.name}
                      </AppText>
                      <AppText variant="caption" color="#a1a1aa">
                        {preset.tag}
                      </AppText>
                    </View>
                    <View style={styles.dotRow}>
                      {dots.map((d) => (
                        <View key={d.id} style={[styles.miniDot, { backgroundColor: d.accent }]} />
                      ))}
                    </View>
                    {selected && <Check size={16} color={dominantAccent} strokeWidth={2.8} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Backup & Restore JSON Modal */}
      <Modal
        visible={backupModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBackupModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <AppText variant="h2" color="#ffffff">
                Scene Backup (JSON)
              </AppText>
              <Pressable onPress={() => setBackupModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>

            <AppText variant="caption" color="#a1a1aa" style={{ lineHeight: 18 }}>
              Export your custom scenes as plain JSON to back them up offline, or paste a JSON
              array below to restore.
            </AppText>

            <View style={styles.backupActions}>
              <Pressable onPress={handleExport} style={styles.vaultActionBtn}>
                <Download size={14} color="#f4f4f5" />
                <AppText variant="caption" weight="bold" color="#f4f4f5">
                  Export
                </AppText>
              </Pressable>
              <Pressable
                onPress={handleImport}
                style={[
                  styles.vaultActionBtn,
                  {
                    borderColor: `${dominantAccent}55`,
                    backgroundColor: `${dominantAccent}18`,
                  },
                ]}
              >
                <Upload size={14} color={dominantAccent} />
                <AppText variant="caption" weight="bold" color={dominantAccent}>
                  Import
                </AppText>
              </Pressable>
              {Platform.OS === 'web' && backupText.length > 0 && (
                <Pressable onPress={handleCopyWeb} style={styles.vaultActionBtn}>
                  {copiedJson ? (
                    <Check size={14} color="#34d399" />
                  ) : (
                    <Copy size={14} color="#f4f4f5" />
                  )}
                  <AppText
                    variant="caption"
                    weight="bold"
                    color={copiedJson ? '#34d399' : '#f4f4f5'}
                  >
                    {copiedJson ? 'Copied' : 'Copy'}
                  </AppText>
                </Pressable>
              )}
            </View>

            <TextInput
              value={backupText}
              onChangeText={setBackupText}
              placeholder="Exported JSON appears here, or paste JSON array to import..."
              placeholderTextColor="#52525b"
              multiline
              textAlignVertical="top"
              style={styles.jsonBox}
            />

            {backupStatus && (
              <View
                style={[
                  styles.statusBanner,
                  {
                    backgroundColor: backupStatus.ok
                      ? 'rgba(52,211,153,0.12)'
                      : 'rgba(244,63,94,0.12)',
                    borderColor: backupStatus.ok
                      ? 'rgba(52,211,153,0.35)'
                      : 'rgba(244,63,94,0.35)',
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color={backupStatus.ok ? '#6ee7b7' : '#fda4af'}
                >
                  {backupStatus.text}
                </AppText>
              </View>
            )}
          </View>
        </View>
      </Modal>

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
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 195,
    gap: 20,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  header: {
    gap: 2,
  },
  eyebrow: {
    letterSpacing: 1.5,
  },
  supporterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(250,204,21,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.4)',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },

  // Sections & Cards
  sectionWrap: {
    gap: 9,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 4,
  },
  bentoCard: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 14,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  fieldGroup: {
    gap: 9,
  },
  inlineLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Inputs
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: '#ffffff',
    fontSize: 13,
    fontFamily: FONTS.medium,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: 14,
  },

  // Theme Swatches & Collection Trigger
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themePill: {
    width: '48.4%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 15,
    borderWidth: 1.5,
  },
  themeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  collectionTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.25,
    marginTop: 2,
  },
  collectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  collectionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatchStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  swatchMini: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: -3,
    borderWidth: 1.5,
    borderColor: '#161619',
  },

  // Switch & Segmented Chips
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
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  permPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },

  // Support / Tip Jar
  supportHeroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  supportIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tierCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 2,
  },
  supportCtaBtn: {
    height: 46,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  footerVersion: {
    textAlign: 'center',
    marginTop: 4,
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '82%',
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
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 24,
  },
  galleryCard: {
    width: '48.2%',
    borderRadius: 18,
    padding: 10,
    borderWidth: 1.5,
    gap: 8,
  },
  galleryMiniSurface: {
    borderRadius: 11,
    padding: 9,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  galleryMiniBar: {
    height: 5,
    borderRadius: 99,
  },
  galleryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalList: {
    gap: 8,
    paddingBottom: 20,
  },
  sceneOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  dotRow: {
    flexDirection: 'row',
    gap: 4,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  backupActions: {
    flexDirection: 'row',
    gap: 8,
  },
  vaultActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  jsonBox: {
    minHeight: 120,
    maxHeight: 200,
    borderRadius: 15,
    padding: 12,
    color: '#e4e4e7',
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  statusBanner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  legalBody: {
    lineHeight: 21,
    paddingBottom: 24,
  },
});