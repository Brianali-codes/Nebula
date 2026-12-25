import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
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
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  Check,
  ChevronRight,
  Coffee,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Lock,
  Moon,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react-native';
import { TRACKS } from '../audio/mixerEngine';
import {
  AOD_STYLES,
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
import { LanguagePickerModal } from '../components/LanguagePickerModal';
import { useT, type TranslationKey } from '../i18n';
import { haptics } from '../utils/haptics';

const SUPPORT_URL = 'https://ko-fi.com/brianalicodes';

const TIP_TIERS: {
  id: SupporterTier;
  price: string;
  label: string;
  subKey: TranslationKey;
}[] = [
  { id: 'espresso', price: '$2', label: 'Espresso', subKey: 'settings.tipEspressoSub' },
  { id: 'latte', price: '$5', label: 'Latte', subKey: 'settings.tipLatteSub' },
  { id: 'studio', price: '$10', label: 'Studio Fuel', subKey: 'settings.tipStudioSub' },
];

const BREAK_OPTIONS: { id: BreakBehavior; labelKey: TranslationKey }[] = [
  { id: 'duck', labelKey: 'focus.breakDuck' },
  { id: 'pause', labelKey: 'focus.breakPause' },
  { id: 'keep', labelKey: 'focus.breakKeep' },
];

const VOLUME_PRESETS = [0.5, 0.7, 0.85, 1];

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
  const isFocused = useIsFocused();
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

  const { t, languagePref, currentLanguageLabel } = useT();

  const [notifGranted, setNotifGranted] = useState(
    Platform.OS !== 'android' || Number(Platform.Version) < 33
  );
  const [selectedTip, setSelectedTip] = useState<SupporterTier>('latte');

  const [codeDraft, setCodeDraft] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  // Modals
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [themeGalleryOpen, setThemeGalleryOpen] = useState(false);
  const [sceneModalOpen, setSceneModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const [backupText, setBackupText] = useState('');
  const [backupStatus, setBackupStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync with actual Android notification permission on mount & app resume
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

  // Paused when tab is unfocused
  const orbPulseAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isFocused) return;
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
  }, [isFocused, isPlaying, orbPulseAnim]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const isSupporter = Boolean(prefs.supporterTier);
  const activeTierObj = TIP_TIERS.find((tier) => tier.id === selectedTip) ?? TIP_TIERS[1];

  const asmrCount = useMemo(() => TRACKS.filter((tr) => tr.category === 'asmr').length, []);
  const proAodCount = useMemo(() => AOD_STYLES.filter((s) => s.supporterOnly).length, []);

  const standardThemes = useMemo(
    () => (Object.values(THEMES) as ThemePalette[]).filter((th) => !th.supporterOnly),
    []
  );
  const supporterThemes = useMemo(
    () => (Object.values(THEMES) as ThemePalette[]).filter((th) => th.supporterOnly),
    []
  );
  const activeSupporterTheme = supporterThemes.find((th) => th.id === prefs.theme) ?? null;

  const startupPreset = useMemo(
    () => allPresets.find((p) => p.id === prefs.startupPresetId) ?? allPresets[0],
    [allPresets, prefs.startupPresetId]
  );

  const handleOpenTipPage = async () => {
    haptics.light();
    try {
      const supported = await Linking.canOpenURL(SUPPORT_URL);
      if (supported) {
        await Linking.openURL(SUPPORT_URL);
        showToast(t('settings.toastKofi'));
      } else {
        showToast(t('settings.toastLinkError'));
      }
    } catch {
      showToast(t('settings.toastLinkError'));
    }
  };

  const handleRedeemCode = async () => {
    const matchedTier = validateSupporterCode(codeDraft);
    if (!matchedTier) {
      haptics.tick();
      setCodeError(t('settings.toastInvalidCode'));
      return;
    }

    haptics.medium();
    setCodeError(null);
    setCodeDraft('');
    await updatePrefs({ supporterTier: matchedTier });
    showToast(t('settings.toastUnlocked'));
  };

  const handleShareApp = async () => {
    haptics.light();
    try {
      await Share.share({
        message: t('settings.shareMessage'),
      });
    } catch {}
  };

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
        showToast(t('settings.toastNotifEnabled'));
      } else if (res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        Linking.openSettings().catch(() => {});
      } else {
        showToast(t('settings.toastNotifDenied'));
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
        hasOnboarded: true,
        supporterTier: prefs.supporterTier,
      });
      showToast(t('settings.toastPrefsRestored'));
    };

    if (Platform.OS === 'web') {
      run();
      return;
    }

    Alert.alert(t('settings.alertResetPrefsTitle'), t('settings.alertResetPrefsBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('insights.resetConfirm'), style: 'destructive', onPress: run },
    ]);
  };

  const confirmResetInsights = () => {
    const run = async () => {
      haptics.medium();
      await resetInsights();
      showToast(t('settings.toastInsightsCleared'));
    };

    if (Platform.OS === 'web') {
      run();
      return;
    }

    Alert.alert(t('settings.alertClearInsightsTitle'), t('settings.alertClearInsightsBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.clearConfirm'), style: 'destructive', onPress: run },
    ]);
  };

  const handleExport = () => {
    haptics.light();
    const json = exportPresetsJson();
    setBackupText(json);
    setBackupStatus({
      text: t('settings.toastExported', { count: customPresets.length }),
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
        {/* Header */}
        <View style={styles.headerRow}>
          <AppText variant="h1" color="#ffffff">
            {t('tabs.settings')}
          </AppText>

          {isSupporter && (
            <View style={styles.supporterBadge}>
              <Crown size={13} color="#FACC15" />
              <AppText variant="caption" weight="bold" color="#FACC15">
                {t('scenes.supporter')}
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

        {/* SECTION 1: APPEARANCE */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('settings.appearance')}
          </AppText>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            {/* Standard Themes */}
            <View style={styles.fieldGroup}>
              <AppText variant="caption" weight="semiBold" color="#d4d4d8">
                {t('settings.theme')}
              </AppText>
              <View style={styles.themeGrid}>
                {standardThemes.map((th) => {
                  const selected = th.id === prefs.theme;
                  return (
                    <Pressable
                      key={th.id}
                      onPress={() => {
                        haptics.tick();
                        updatePrefs({ theme: th.id });
                      }}
                      style={({ pressed }) => [
                        styles.themePill,
                        {
                          backgroundColor: th.bg,
                          borderColor: selected ? th.accent : 'rgba(255,255,255,0.08)',
                        },
                        pressed && { transform: [{ scale: 0.97 }] },
                      ]}
                    >
                      <View style={[styles.themeDot, { backgroundColor: th.accent }]} />
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                        style={{ flex: 1 }}
                        numberOfLines={1}
                      >
                        {th.label}
                      </AppText>
                      {selected && <Check size={13} color={th.accent} strokeWidth={2.8} />}
                    </Pressable>
                  );
                })}
              </View>

              {/* Supporter Theme Collection */}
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
                      {t('settings.supporterThemes', { count: supporterThemes.length })}
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa" numberOfLines={1}>
                      {activeSupporterTheme
                        ? activeSupporterTheme.label
                        : isSupporter
                          ? t('settings.allUnlocked')
                          : t('settings.previewPalettes')}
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

            <View style={styles.divider} />

            {/* Language Picker Row */}
            <Pressable
              onPress={() => {
                haptics.tick();
                setLanguageModalOpen(true);
              }}
              style={styles.navRow}
            >
              <View style={[styles.iconBox, { backgroundColor: `${dominantAccent}1A` }]}>
                <Globe size={15} color={dominantAccent} />
              </View>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  {t('settings.language')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {languagePref === 'system'
                    ? `${t('settings.languageSystem')} · ${currentLanguageLabel}`
                    : currentLanguageLabel}
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            {Platform.OS !== 'web' && (
              <>
                <View style={styles.divider} />
                <View style={styles.rowItem}>
                  <View style={styles.rowText}>
                    <AppText variant="body" weight="bold" color="#f4f4f5">
                      {t('settings.autoZen')}
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa">
                      {t('settings.autoZenSub')}
                    </AppText>
                  </View>
                  <StudioToggle
                    value={Boolean(prefs.autoAodOnCharge)}
                    accent={dominantAccent}
                    onToggle={() => {
                      haptics.tick();
                      updatePrefs({ autoAodOnCharge: !prefs.autoAodOnCharge });
                    }}
                  />
                </View>
              </>
            )}
          </View>
        </View>

        {/* SECTION 2: AUDIO */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('settings.audio')}
          </AppText>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <View style={styles.rowItem}>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  {t('settings.mixWithOthers')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {t('settings.mixWithOthersSub')}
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

            <View style={styles.rowItem}>
              <View style={styles.rowText}>
                <AppText variant="body" weight="bold" color="#f4f4f5">
                  {t('settings.haptics')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {t('settings.hapticsSub')}
                </AppText>
              </View>
              <StudioToggle
                value={prefs.hapticsEnabled !== false}
                accent={dominantAccent}
                onToggle={() => {
                  const next = prefs.hapticsEnabled === false;
                  updatePrefs({ hapticsEnabled: next });
                  if (next) haptics.light();
                }}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <View style={styles.rowBetween}>
                <View style={styles.inlineLabel}>
                  <Volume2 size={13} color="#a1a1aa" />
                  <AppText variant="body" weight="bold" color="#f4f4f5">
                    {t('settings.masterVolume')}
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
                  {t('settings.startupScene')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {startupPreset?.name ?? 'Nebula Drift'}
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            {Platform.OS === 'android' && (
              <>
                <View style={styles.divider} />
                <View style={styles.navRow}>
                  <View style={[styles.iconBox, { backgroundColor: `${theme.accent}1A` }]}>
                    <Bell size={15} color={theme.accent} />
                  </View>
                  <View style={styles.rowText}>
                    <AppText variant="body" weight="bold" color="#f4f4f5">
                      {t('settings.notifications')}
                    </AppText>
                    <AppText variant="caption" color="#a1a1aa">
                      {t('settings.notificationsSub')}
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
                      {notifGranted ? t('settings.allowed') : t('settings.allow')}
                    </AppText>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>

        {/* SECTION 3: TIMERS */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('settings.timers')}
          </AppText>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <View style={styles.fieldGroup}>
              <AppText variant="body" weight="bold" color="#f4f4f5">
                {t('focus.focusCadence')}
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
                {t('focus.breakAudio')}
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
                        {t(opt.labelKey)}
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
                  {t('settings.sleepFadeOut')}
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

        {/* SECTION 4: SUPPORT */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('settings.support')}
          </AppText>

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
                  {isSupporter ? t('settings.supporterUnlocked') : t('settings.supportNebula')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa" style={{ lineHeight: 17 }}>
                  {isSupporter
                    ? t('settings.supporterUnlockedSub', {
                        themes: supporterThemes.length,
                        asmr: asmrCount,
                        aods: proAodCount,
                      })
                    : t('settings.supportNebulaSub', {
                        themes: supporterThemes.length,
                        asmr: asmrCount,
                        aods: proAodCount,
                      })}
                </AppText>
              </View>
            </View>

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
                      {t(tier.subKey)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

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
                  ? t('settings.leaveTip', { price: activeTierObj.price })
                  : t('settings.supportKofi', { price: activeTierObj.price })}
              </AppText>
              <ExternalLink size={14} color="#0D0D0F" strokeWidth={2.4} />
            </Pressable>

            {!isSupporter && (
              <>
                <View style={styles.divider} />
                <View style={styles.fieldGroup}>
                  <View style={styles.inlineLabel}>
                    <KeyRound size={13} color={theme.accent} />
                    <AppText variant="caption" weight="semiBold" color="#d4d4d8">
                      {t('settings.supporterCode')}
                    </AppText>
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput
                      value={codeDraft}
                      onChangeText={(txt) => {
                        setCodeDraft(txt);
                        if (codeError) setCodeError(null);
                      }}
                      placeholder={t('settings.enterKofiCode')}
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
                        {t('mixer.unlock')}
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

            <Pressable onPress={handleShareApp} style={styles.navRow}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(251,113,133,0.14)' }]}>
                <Share2 size={15} color="#fb7185" />
              </View>
              <AppText variant="body" weight="bold" color="#f4f4f5" style={{ flex: 1 }}>
                {t('settings.shareNebula')}
              </AppText>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>
          </View>
        </View>

        {/* SECTION 5: DATA */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('settings.data')}
          </AppText>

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
                  {t('settings.backupRestore')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {customPresets.length === 1
                    ? t('settings.customSceneOne')
                    : t('settings.customScenesCount', { count: customPresets.length })}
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
                  {t('settings.clearInsights')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  {t('settings.streakSummary', {
                    days: insights.currentStreak,
                    hours: insights.totalHoursListened,
                  })}
                </AppText>
              </View>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={confirmResetDefaults} style={styles.navRow}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(255,255,255,0.07)' }]}>
                <RotateCcw size={15} color="#d4d4d8" />
              </View>
              <AppText variant="body" weight="bold" color="#f4f4f5" style={{ flex: 1 }}>
                {t('settings.resetPrefs')}
              </AppText>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>
          </View>
        </View>

        {/* SECTION 6: ABOUT */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('settings.about')}
          </AppText>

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
                {t('settings.privacyPolicy')}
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
                {t('settings.terms')}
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
                {t('settings.replayOnboarding')}
              </AppText>
              <ChevronRight size={16} color="#71717a" />
            </Pressable>
          </View>
        </View>

        <AppText variant="caption" color="#52525b" style={styles.footerVersion}>
          Nebula v1.1.0
        </AppText>
      </ScrollView>

      {/* Language Picker Modal */}
      <LanguagePickerModal
        visible={languageModalOpen}
        onClose={() => setLanguageModalOpen(false)}
      />

      {/* Supporter Theme Gallery Modal */}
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
                  {t('settings.supporterThemesTitle')}
                </AppText>
              </View>
              <Pressable
                onPress={() => setThemeGalleryOpen(false)}
                style={styles.modalCloseBtn}
              >
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.galleryGrid}
            >
              {supporterThemes.map((th) => {
                const selected = th.id === prefs.theme;
                return (
                  <Pressable
                    key={th.id}
                    onPress={() => {
                      if (!isSupporter) {
                        haptics.tick();
                        setThemeGalleryOpen(false);
                        showToast(t('settings.toastRedeemTheme'));
                        return;
                      }
                      haptics.tick();
                      updatePrefs({ theme: th.id });
                    }}
                    style={({ pressed }) => [
                      styles.galleryCard,
                      {
                        backgroundColor: th.bg,
                        borderColor: selected ? th.accent : 'rgba(255,255,255,0.09)',
                        opacity: isSupporter ? 1 : 0.85,
                      },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <View style={[styles.galleryMiniSurface, { backgroundColor: th.card }]}>
                      <View
                        style={[
                          styles.galleryMiniBar,
                          { backgroundColor: th.accent, width: '68%' },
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
                      <View style={[styles.themeDot, { backgroundColor: th.accent }]} />
                      <AppText
                        variant="caption"
                        weight="bold"
                        color={selected ? '#ffffff' : '#d4d4d8'}
                        style={{ flex: 1 }}
                        numberOfLines={1}
                      >
                        {th.label}
                      </AppText>
                      {selected ? (
                        <Check size={13} color={th.accent} strokeWidth={2.8} />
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
                {t('settings.startupScene')}
              </AppText>
              <Pressable onPress={() => setSceneModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalList}>
              {allPresets.map((preset) => {
                const selected = prefs.startupPresetId === preset.id;
                const dots = TRACKS.filter((tr) => (preset.mix[tr.id] ?? 0) > 0.05).slice(0, 4);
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
                {t('settings.sceneBackup')}
              </AppText>
              <Pressable onPress={() => setBackupModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={18} color="#e4e4e7" />
              </Pressable>
            </View>

            <View style={styles.backupActions}>
              <Pressable onPress={handleExport} style={styles.vaultActionBtn}>
                <Download size={14} color="#f4f4f5" />
                <AppText variant="caption" weight="bold" color="#f4f4f5">
                  {t('settings.export')}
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
                  {t('settings.import')}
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
                    {copiedJson ? t('settings.copied') : t('settings.copy')}
                  </AppText>
                </Pressable>
              )}
            </View>

            <TextInput
              value={backupText}
              onChangeText={setBackupText}
              placeholder={t('settings.jsonPlaceholder')}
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
                {legalModal === 'privacy' ? t('settings.privacyPolicy') : t('settings.terms')}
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

  sectionWrap: {
    gap: 9,
  },
  sectionLabel: {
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
    justifyContent: 'space-between',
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