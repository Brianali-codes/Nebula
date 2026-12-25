import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Clock,
  Flame,
  Headphones,
  Moon,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react-native';
import { TRACKS } from '../audio/mixerEngine';
import { renderTrackIcon } from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { AppText } from '../components/AppText';
import { useT, type TranslationKey } from '../i18n';
import { haptics } from '../utils/haptics';

const SLEEP_RATINGS: { value: 1 | 2 | 3 | 4 | 5; labelKey: TranslationKey }[] = [
  { value: 1, labelKey: 'insights.sleepRestless' },
  { value: 2, labelKey: 'insights.sleepLight' },
  { value: 3, labelKey: 'insights.sleepOkay' },
  { value: 4, labelKey: 'insights.sleepGood' },
  { value: 5, labelKey: 'insights.sleepDeep' },
];

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getShortDayLetter(dateStr: string, bcp47: string): string {
  try {
    return parseLocalDate(dateStr)
      .toLocaleDateString(bcp47, { weekday: 'short' })
      .slice(0, 1);
  } catch {
    return parseLocalDate(dateStr)
      .toLocaleDateString(undefined, { weekday: 'short' })
      .slice(0, 1);
  }
}

function getReadableDay(
  dateStr: string,
  isToday: boolean,
  bcp47: string,
  todayLabel: string
): string {
  if (isToday) return todayLabel;
  try {
    return parseLocalDate(dateStr).toLocaleDateString(bcp47, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return parseLocalDate(dateStr).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }
}

export function InsightsScreen() {
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const isWide = width >= 660;
  const { t, bcp47 } = useT();

  const {
    isPlaying,
    insights,
    allTracks,
    logSleepQuality,
    resetInsights,
    theme,
    dominantAccent,
  } = useMixer();

  const [chartTab, setChartTab] = useState<'listening' | 'sleep'>('listening');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(
    Math.max(0, insights.last7Days.length - 1)
  );

  // Signature top-right pulsing orb (paused when tab is unfocused)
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

  const topTrack = useMemo(
    () => allTracks.find((tr) => tr.id === insights.topTrackId) ?? null,
    [allTracks, insights.topTrackId]
  );

  const maxDailyMin = useMemo(() => {
    const mins = insights.last7Days.map((d) => Math.round(d.listenedSec / 60));
    return Math.max(15, ...mins);
  }, [insights.last7Days]);

  const weekSummary = useMemo(() => {
    let totalMin = 0;
    let activeDays = 0;
    for (const d of insights.last7Days) {
      const m = Math.round(d.listenedSec / 60);
      totalMin += m;
      if (d.listenedSec >= 60 || d.focusSessions > 0 || d.sleepSessions > 0) {
        activeDays += 1;
      }
    }
    return { totalMin, activeDays };
  }, [insights.last7Days]);

  const safeIdx = Math.min(
    Math.max(0, selectedDayIdx),
    Math.max(0, insights.last7Days.length - 1)
  );
  const selectedDay = insights.last7Days[safeIdx] ?? null;
  const selectedIsToday = safeIdx === insights.last7Days.length - 1;

  const handleRateSleep = (rating: 1 | 2 | 3 | 4 | 5) => {
    haptics.light();
    logSleepQuality(rating);
  };

  const handleReset = () => {
    const run = () => {
      haptics.medium();
      resetInsights();
    };
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(t('insights.resetTitle'), t('insights.resetBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('insights.resetConfirm'), style: 'destructive', onPress: run },
    ]);
  };

  const chartAccent = chartTab === 'listening' ? dominantAccent : '#a78bfa';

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

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerRow}>
          <AppText variant="h1" color="#ffffff">
            {t('tabs.insights')}
          </AppText>

          <View
            style={[
              styles.bestBadge,
              {
                backgroundColor: `${dominantAccent}18`,
                borderColor: `${dominantAccent}44`,
              },
            ]}
          >
            <Trophy size={13} color={dominantAccent} />
            <AppText variant="caption" weight="bold" color={dominantAccent}>
              {t('insights.bestStreak', { count: insights.bestStreak })}
            </AppText>
          </View>
        </View>

        {/* Hero Streak & Weekly Cadence Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.card,
              borderColor:
                insights.currentStreak > 0 ? `${dominantAccent}44` : 'rgba(255,255,255,0.08)',
            },
          ]}
        >
          <View style={styles.streakTop}>
            <View style={styles.streakLeft}>
              <View
                style={[
                  styles.flameCircle,
                  {
                    backgroundColor: `${dominantAccent}1E`,
                    borderColor: `${dominantAccent}44`,
                  },
                ]}
              >
                <Flame size={22} color={dominantAccent} fill={`${dominantAccent}55`} />
              </View>
              <View style={{ gap: 1 }}>
                <AppText variant="eyebrow" color="#71717a" style={styles.eyebrowSmall}>
                  {t('insights.currentStreak')}
                </AppText>
                <View style={styles.streakNumRow}>
                  <AppText variant="h1" weight="extraBold" color="#ffffff" style={styles.streakNum}>
                    {insights.currentStreak}
                  </AppText>
                  <AppText variant="body" weight="semiBold" color="#a1a1aa">
                    {insights.currentStreak === 1 ? t('insights.dayOne') : t('insights.dayMany')}
                  </AppText>
                </View>
              </View>
            </View>

            <View style={styles.todayCluster}>
              <View style={styles.todayPill}>
                <AppText variant="numeric" color="#ffffff" style={styles.microText}>
                  {insights.todayMinutes}m
                </AppText>
                <AppText variant="caption" color="#a1a1aa" style={styles.microText}>
                  {t('insights.today').toLowerCase()}
                </AppText>
              </View>
              <AppText variant="caption" color="#71717a" style={styles.microText}>
                {t('insights.activeDays', { count: weekSummary.activeDays })}
              </AppText>
            </View>
          </View>

          {/* 7-Day Activity Strip */}
          <View style={styles.weekStrip}>
            {insights.last7Days.map((day, idx) => {
              const active =
                day.listenedSec >= 60 || day.focusSessions > 0 || day.sleepSessions > 0;
              const isToday = idx === insights.last7Days.length - 1;
              return (
                <Pressable
                  key={day.date}
                  onPress={() => {
                    haptics.tick();
                    setSelectedDayIdx(idx);
                  }}
                  style={styles.weekDayCol}
                >
                  <View
                    style={[
                      styles.weekDotOuter,
                      isToday && { borderColor: `${dominantAccent}88` },
                    ]}
                  >
                    <View
                      style={[
                        styles.weekDot,
                        active
                          ? { backgroundColor: dominantAccent }
                          : { backgroundColor: 'rgba(255,255,255,0.09)' },
                      ]}
                    />
                  </View>
                  <AppText
                    variant="caption"
                    weight={isToday ? 'bold' : 'medium'}
                    color={isToday ? '#ffffff' : '#71717a'}
                    style={styles.microText}
                  >
                    {getShortDayLetter(day.date, bcp47)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2x2 Bento Stats Grid */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('insights.overview')}
          </AppText>

          <View style={[styles.statsGrid, isWide && styles.statsGridWide]}>
            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <View style={[styles.iconBox, { backgroundColor: `${dominantAccent}1A` }]}>
                <Clock size={15} color={dominantAccent} />
              </View>
              <View style={styles.statTextGroup}>
                <AppText variant="h2" weight="extraBold" color="#ffffff">
                  {insights.totalHoursListened}h
                </AppText>
                <AppText variant="caption" color="#71717a" numberOfLines={1}>
                  {t('insights.totalListened')}
                </AppText>
              </View>
            </View>

            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(52,211,153,0.14)' }]}>
                <Timer size={15} color="#34d399" />
              </View>
              <View style={styles.statTextGroup}>
                <AppText variant="h2" weight="extraBold" color="#ffffff">
                  {insights.totalFocusSessions}
                </AppText>
                <AppText variant="caption" color="#71717a" numberOfLines={1}>
                  {t('insights.focusSummary', { min: insights.totalFocusMinutes })}
                </AppText>
              </View>
            </View>

            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(167,139,250,0.16)' }]}>
                <Moon size={15} color="#a78bfa" />
              </View>
              <View style={styles.statTextGroup}>
                <AppText variant="h2" weight="extraBold" color="#ffffff">
                  {insights.avgSleepQuality !== null ? `${insights.avgSleepQuality}/5` : '—'}
                </AppText>
                <AppText variant="caption" color="#71717a" numberOfLines={1}>
                  {t('insights.avgSleep')}
                </AppText>
              </View>
            </View>

            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: topTrack
                      ? `${topTrack.accent}1C`
                      : 'rgba(255,255,255,0.06)',
                  },
                ]}
              >
                {topTrack ? (
                  renderTrackIcon(topTrack.id, topTrack.accent, 15)
                ) : (
                  <Headphones size={15} color="#71717a" />
                )}
              </View>
              <View style={styles.statTextGroup}>
                <AppText variant="h3" weight="bold" color="#ffffff" numberOfLines={1}>
                  {topTrack ? topTrack.name : t('insights.noDataYet')}
                </AppText>
                <AppText variant="caption" color="#71717a" numberOfLines={1}>
                  {t('insights.topSound')}
                </AppText>
              </View>
            </View>
          </View>
        </View>

        {/* Interactive 7-Day Activity Card */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeaderRow}>
            <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
              {t('insights.last7Days')}
            </AppText>
            <AppText variant="caption" weight="semiBold" color="#a1a1aa" style={styles.microText}>
              {chartTab === 'listening'
                ? t('insights.totalMin', { min: weekSummary.totalMin })
                : insights.avgSleepQuality !== null
                  ? t('insights.avgRating', { avg: insights.avgSleepQuality })
                  : t('insights.noRatingsYet')}
            </AppText>
          </View>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            {/* Segmented Switcher */}
            <View style={styles.chartSwitcher}>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setChartTab('listening');
                }}
                style={[
                  styles.chartSwitchBtn,
                  chartTab === 'listening' && {
                    backgroundColor: `${dominantAccent}22`,
                    borderColor: `${dominantAccent}55`,
                  },
                ]}
              >
                <Sparkles
                  size={12}
                  color={chartTab === 'listening' ? dominantAccent : '#71717a'}
                />
                <AppText
                  variant="caption"
                  weight="bold"
                  color={chartTab === 'listening' ? '#ffffff' : '#71717a'}
                >
                  {t('insights.listening')}
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.tick();
                  setChartTab('sleep');
                }}
                style={[
                  styles.chartSwitchBtn,
                  chartTab === 'sleep' && {
                    backgroundColor: 'rgba(167,139,250,0.2)',
                    borderColor: 'rgba(167,139,250,0.55)',
                  },
                ]}
              >
                <Moon size={12} color={chartTab === 'sleep' ? '#a78bfa' : '#71717a'} />
                <AppText
                  variant="caption"
                  weight="bold"
                  color={chartTab === 'sleep' ? '#ffffff' : '#71717a'}
                >
                  {t('insights.sleepQuality')}
                </AppText>
              </Pressable>
            </View>

            {/* Tappable 7-Day Bar Chart */}
            <View style={styles.barChart}>
              {insights.last7Days.map((day, idx) => {
                const isSelected = idx === safeIdx;
                const mins = Math.round(day.listenedSec / 60);
                const sleepQ = day.sleepQuality ?? 0;

                const hasVal = chartTab === 'listening' ? mins > 0 : sleepQ > 0;
                const heightPct =
                  chartTab === 'listening'
                    ? hasVal
                      ? Math.max(10, Math.round((mins / maxDailyMin) * 100))
                      : 6
                    : hasVal
                      ? Math.round((sleepQ / 5) * 100)
                      : 6;

                const topLabel =
                  chartTab === 'listening'
                    ? mins > 0
                      ? `${mins}m`
                      : ''
                    : sleepQ > 0
                      ? `${sleepQ}`
                      : '';

                return (
                  <Pressable
                    key={day.date}
                    onPress={() => {
                      haptics.tick();
                      setSelectedDayIdx(idx);
                    }}
                    style={styles.barCol}
                  >
                    <AppText
                      variant="caption"
                      weight={isSelected ? 'bold' : 'medium'}
                      color={isSelected ? '#ffffff' : hasVal ? chartAccent : '#52525b'}
                      style={styles.barValue}
                    >
                      {topLabel}
                    </AppText>
                    <View
                      style={[
                        styles.barTrack,
                        isSelected && {
                          backgroundColor: 'rgba(255,255,255,0.09)',
                          borderColor: `${chartAccent}55`,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: hasVal
                              ? chartAccent
                              : 'rgba(255,255,255,0.08)',
                            opacity: isSelected ? 1 : hasVal ? 0.72 : 0.6,
                          },
                        ]}
                      />
                    </View>
                    <AppText
                      variant="caption"
                      weight={isSelected ? 'bold' : 'medium'}
                      color={isSelected ? '#ffffff' : '#71717a'}
                      style={styles.microText}
                    >
                      {getShortDayLetter(day.date, bcp47)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {/* Selected Day Breakdown Strip */}
            {selectedDay && (
              <View style={styles.dayDetailStrip}>
                <AppText variant="caption" weight="bold" color="#e4e4e7">
                  {getReadableDay(selectedDay.date, selectedIsToday, bcp47, t('insights.today'))}
                </AppText>
                <View style={styles.dayDetailPills}>
                  <AppText variant="caption" color="#a1a1aa" style={styles.microText}>
                    {t('insights.minListened', {
                      min: Math.round(selectedDay.listenedSec / 60),
                    })}
                  </AppText>
                  <AppText variant="caption" color="#52525b" style={styles.microText}>
                    ·
                  </AppText>
                  <AppText variant="caption" color="#34d399" style={styles.microText}>
                    {t('insights.focusCount', { count: selectedDay.focusSessions })}
                  </AppText>
                  {selectedDay.sleepQuality ? (
                    <>
                      <AppText variant="caption" color="#52525b" style={styles.microText}>
                        ·
                      </AppText>
                      <AppText variant="caption" color="#a78bfa" style={styles.microText}>
                        {t('insights.sleepScore', { score: selectedDay.sleepQuality })}
                      </AppText>
                    </>
                  ) : null}
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Dedicated Daily Sleep Check-In Card */}
        <View style={styles.sectionWrap}>
          <AppText variant="eyebrow" color="#71717a" style={styles.sectionLabel}>
            {t('insights.sleepCheckIn')}
          </AppText>

          <View style={[styles.bentoCard, { backgroundColor: theme.card }]}>
            <View style={styles.checkInHeader}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(167,139,250,0.16)' }]}>
                <Moon size={15} color="#a78bfa" />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <AppText variant="body" weight="bold" color="#ffffff">
                  {t('insights.sleepQuestion')}
                </AppText>
                <AppText variant="caption" color="#71717a">
                  {insights.todaySleepQuality
                    ? t('insights.sleepLogged', { score: insights.todaySleepQuality })
                    : t('insights.sleepPrompt')}
                </AppText>
              </View>
            </View>

            <View style={styles.ratingRow}>
              {SLEEP_RATINGS.map((item) => {
                const selected = insights.todaySleepQuality === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => handleRateSleep(item.value)}
                    style={({ pressed }) => [
                      styles.ratingPill,
                      selected && {
                        backgroundColor: 'rgba(167,139,250,0.2)',
                        borderColor: '#a78bfa',
                      },
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                  >
                    <AppText
                      variant="numeric"
                      color={selected ? '#ffffff' : '#d4d4d8'}
                      style={{ fontSize: 15 }}
                    >
                      {item.value}
                    </AppText>
                    <AppText
                      variant="caption"
                      color={selected ? '#e4e4e7' : '#71717a'}
                      style={styles.ratingLabel}
                      numberOfLines={1}
                    >
                      {t(item.labelKey)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Subtle Reset Data Action */}
        <Pressable
          onPress={handleReset}
          style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.6 }]}
        >
          <Trash2 size={14} color="#71717a" />
          <AppText variant="caption" weight="semiBold" color="#71717a">
            {t('insights.resetData')}
          </AppText>
        </Pressable>
      </ScrollView>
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
    gap: 18,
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
  bestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },

  // Hero Streak Card
  heroCard: {
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    gap: 18,
  },
  streakTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  flameCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrowSmall: {
    fontSize: 10,
    letterSpacing: 1.2,
  },
  streakNumRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  streakNum: {
    fontSize: 32,
    lineHeight: 36,
  },
  todayCluster: {
    alignItems: 'flex-end',
    gap: 4,
  },
  todayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  weekDayCol: {
    alignItems: 'center',
    gap: 6,
  },
  weekDotOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  microText: {
    fontSize: 11,
  },

  // Bento Sections
  sectionWrap: {
    gap: 9,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 4,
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
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 2x2 Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statsGridWide: {
    flexWrap: 'nowrap',
  },
  statCard: {
    flexGrow: 1,
    flexBasis: '46%',
    borderRadius: 22,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 10,
  },
  statTextGroup: {
    gap: 2,
  },

  // Interactive Chart Card
  chartSwitcher: {
    flexDirection: 'row',
    gap: 8,
  },
  chartSwitchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 138,
    gap: 8,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    gap: 6,
  },
  barValue: {
    fontSize: 10,
    height: 14,
  },
  barTrack: {
    flex: 1,
    width: 16,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.04)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 99,
  },
  dayDetailStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  dayDetailPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },

  // Sleep Check-In Card
  checkInHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 7,
  },
  ratingPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 2,
  },
  ratingLabel: {
    fontSize: 9.5,
  },

  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    opacity: 0.78,
  },
});