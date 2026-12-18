import React, { useMemo } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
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
import { haptics } from '../utils/haptics';

const SLEEP_RATINGS: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: 'Restless' },
  { value: 2, label: 'Light' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Deep' },
];

function getShortDayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1);
}

export function InsightsScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 660;

  const { insights, logSleepQuality, resetInsights, theme, dominantAccent } = useMixer();

  const topTrack = useMemo(
    () => TRACKS.find((t) => t.id === insights.topTrackId) ?? null,
    [insights.topTrackId]
  );

  const maxDailyMin = useMemo(() => {
    const mins = insights.last7Days.map((d) => Math.round(d.listenedSec / 60));
    return Math.max(15, ...mins);
  }, [insights.last7Days]);

  const handleRateSleep = (rating: 1 | 2 | 3 | 4 | 5) => {
    haptics.light();
    logSleepQuality(rating);
  };

  const handleReset = () => {
    if (Platform.OS === 'web') {
      resetInsights();
      return;
    }
    Alert.alert(
      'Reset Insights?',
      'This will clear your streak, listening history, and sleep ratings.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: () => resetInsights() },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <AppText variant="h1" color="#ffffff">
              Insights
            </AppText>
          </View>

          <View
            style={[
              styles.bestBadge,
              {
                backgroundColor: `${dominantAccent}1A`,
                borderColor: `${dominantAccent}44`,
              },
            ]}
          >
            <Trophy size={13} color={dominantAccent} />
            <AppText variant="caption" weight="bold" color={dominantAccent}>
              Best: {insights.bestStreak}d
            </AppText>
          </View>
        </View>

        {/* Hero Streak Card */}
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
              <View style={[styles.flameCircle, { backgroundColor: `${dominantAccent}22` }]}>
                <Flame size={24} color={dominantAccent} fill={`${dominantAccent}55`} />
              </View>
              <View>
                <AppText variant="eyebrow" color="#71717a">
                  CURRENT STREAK
                </AppText>
                <View style={styles.streakNumRow}>
                  <AppText variant="h1" weight="extraBold" color="#ffffff" style={styles.streakNum}>
                    {insights.currentStreak}
                  </AppText>
                  <AppText variant="body" weight="semiBold" color="#a1a1aa">
                    {insights.currentStreak === 1 ? 'day' : 'days'}
                  </AppText>
                </View>
              </View>
            </View>

            <View style={styles.todayPill}>
              <AppText variant="caption" weight="bold" color="#e4e4e7">
                {insights.todayMinutes}m today
              </AppText>
            </View>
          </View>

          {/* 7-Day Activity Dots */}
          <View style={styles.weekStrip}>
            {insights.last7Days.map((day, idx) => {
              const active =
                day.listenedSec >= 60 || day.focusSessions > 0 || day.sleepSessions > 0;
              const isToday = idx === insights.last7Days.length - 1;
              return (
                <View key={day.date} style={styles.weekDayCol}>
                  <View
                    style={[
                      styles.weekDot,
                      active
                        ? { backgroundColor: dominantAccent }
                        : { backgroundColor: 'rgba(255,255,255,0.08)' },
                      isToday && { borderWidth: 1.5, borderColor: '#ffffff' },
                    ]}
                  />
                  <AppText
                    variant="caption"
                    weight={isToday ? 'bold' : 'medium'}
                    color={isToday ? '#ffffff' : '#71717a'}
                    style={styles.microText}
                  >
                    {getShortDayLabel(day.date)}
                  </AppText>
                </View>
              );
            })}
          </View>
        </View>

        {/* 2x2 Bento Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            <Clock size={16} color={dominantAccent} />
            <AppText variant="h2" weight="extraBold" color="#ffffff">
              {insights.totalHoursListened}h
            </AppText>
            <AppText variant="caption" color="#71717a">
              Total listened
            </AppText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            <Timer size={16} color="#34d399" />
            <AppText variant="h2" weight="extraBold" color="#ffffff">
              {insights.totalFocusSessions}
            </AppText>
            <AppText variant="caption" color="#71717a">
              Focus cycles ({insights.totalFocusMinutes}m)
            </AppText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            <Moon size={16} color="#a78bfa" />
            <AppText variant="h2" weight="extraBold" color="#ffffff">
              {insights.avgSleepQuality !== null ? `${insights.avgSleepQuality}/5` : '—'}
            </AppText>
            <AppText variant="caption" color="#71717a">
              Avg sleep quality
            </AppText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            {topTrack ? (
              renderTrackIcon(topTrack.id, topTrack.accent, 16)
            ) : (
              <Headphones size={16} color="#71717a" />
            )}
            <AppText variant="h3" weight="bold" color="#ffffff" numberOfLines={1}>
              {topTrack ? topTrack.name : 'No data yet'}
            </AppText>
            <AppText variant="caption" color="#71717a">
              Top sound layer
            </AppText>
          </View>
        </View>

        {/* Charts Row */}
        <View style={[styles.chartsRow, isWide && styles.chartsRowWide]}>
          {/* 7-Day Listening Bar Chart */}
          <View
            style={[
              styles.bentoCard,
              isWide && styles.bentoHalf,
              { backgroundColor: theme.card },
            ]}
          >
            <View style={styles.cardHeader}>
              <AppText variant="eyebrow" color="#71717a">
                LISTENING (LAST 7 DAYS)
              </AppText>
              <Sparkles size={13} color={dominantAccent} />
            </View>

            <View style={styles.barChart}>
              {insights.last7Days.map((day) => {
                const mins = Math.round(day.listenedSec / 60);
                const heightPct = Math.max(6, Math.round((mins / maxDailyMin) * 100));
                return (
                  <View key={day.date} style={styles.barCol}>
                    <AppText variant="caption" color="#71717a" style={styles.barValue}>
                      {mins > 0 ? `${mins}m` : ''}
                    </AppText>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPct}%`,
                            backgroundColor:
                              mins > 0 ? dominantAccent : 'rgba(255,255,255,0.08)',
                          },
                        ]}
                      />
                    </View>
                    <AppText variant="caption" color="#71717a" style={styles.microText}>
                      {getShortDayLabel(day.date)}
                    </AppText>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Sleep Quality Over Time + Check-In */}
          <View
            style={[
              styles.bentoCard,
              isWide && styles.bentoHalf,
              { backgroundColor: theme.card },
            ]}
          >
            <View style={styles.cardHeader}>
              <AppText variant="eyebrow" color="#71717a">
                SLEEP QUALITY (7 DAYS)
              </AppText>
              <Moon size={13} color="#a78bfa" />
            </View>

            <View style={styles.barChart}>
              {insights.last7Days.map((day) => {
                const q = day.sleepQuality ?? 0;
                const heightPct = q > 0 ? Math.round((q / 5) * 100) : 6;
                return (
                  <View key={day.date} style={styles.barCol}>
                    <AppText variant="caption" color="#a78bfa" style={styles.barValue}>
                      {q > 0 ? `${q}` : ''}
                    </AppText>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: q > 0 ? '#a78bfa' : 'rgba(255,255,255,0.08)',
                          },
                        ]}
                      />
                    </View>
                    <AppText variant="caption" color="#71717a" style={styles.microText}>
                      {getShortDayLabel(day.date)}
                    </AppText>
                  </View>
                );
              })}
            </View>

            {/* Daily Sleep Check-In */}
            <View style={styles.checkInWrap}>
              <AppText variant="caption" weight="semiBold" color="#a1a1aa">
                How did you sleep last night?
              </AppText>
              <View style={styles.ratingRow}>
                {SLEEP_RATINGS.map((item) => {
                  const selected = insights.todaySleepQuality === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      onPress={() => handleRateSleep(item.value)}
                      style={[
                        styles.ratingPill,
                        selected && {
                          backgroundColor: 'rgba(167,139,250,0.2)',
                          borderColor: '#a78bfa',
                        },
                      ]}
                    >
                      <AppText
                        variant="numeric"
                        weight="bold"
                        color={selected ? '#ffffff' : '#a1a1aa'}
                      >
                        {item.value}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={selected ? '#e4e4e7' : '#71717a'}
                        style={styles.ratingLabel}
                        numberOfLines={1}
                      >
                        {item.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* Reset Data Button */}
        <Pressable onPress={handleReset} style={styles.resetBtn}>
          <Trash2 size={14} color="#71717a" />
          <AppText variant="caption" weight="semiBold" color="#71717a">
            Reset Insights Data
          </AppText>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 190,
    gap: 16,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  heroCard: {
    borderRadius: 26,
    padding: 20,
    borderWidth: 1,
    gap: 18,
  },
  streakTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  flameCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakNumRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  streakNum: {
    fontSize: 32,
  },
  todayPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  weekDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  microText: {
    fontSize: 11,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: '46%',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 6,
  },
  chartsRow: { gap: 12 },
  chartsRowWide: { flexDirection: 'row' },
  bentoHalf: { flex: 1 },
  bentoCard: {
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 132,
    gap: 8,
    paddingTop: 12,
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
    width: 14,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 99,
  },
  checkInWrap: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 6,
  },
  ratingPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 2,
  },
  ratingLabel: {
    fontSize: 9,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    opacity: 0.8,
  },
});