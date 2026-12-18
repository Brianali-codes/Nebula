import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TrackId } from '../audio/mixerEngine';

const INSIGHTS_STORAGE_KEY = '@nebula_insights_v1';

export interface DailyInsight {
  date: string; // YYYY-MM-DD (local time)
  listenedSec: number;
  focusMinutes: number;
  focusSessions: number;
  sleepSessions: number;
  sleepDurationMin: number;
  sleepQuality?: 1 | 2 | 3 | 4 | 5; // 1 = Restless, 5 = Deep Rest
  trackSeconds: Partial<Record<TrackId, number>>;
}

export interface InsightsData {
  days: Record<string, DailyInsight>;
  bestStreak: number;
}

export interface InsightsSummary {
  currentStreak: number;
  bestStreak: number;
  totalHoursListened: number;
  todayMinutes: number;
  totalFocusSessions: number;
  totalFocusMinutes: number;
  avgSleepQuality: number | null; // 1.0 - 5.0
  todaySleepQuality: number | null;
  topTrackId: TrackId | null;
  last7Days: DailyInsight[];
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyDay(date: string): DailyInsight {
  return {
    date,
    listenedSec: 0,
    focusMinutes: 0,
    focusSessions: 0,
    sleepSessions: 0,
    sleepDurationMin: 0,
    trackSeconds: {},
  };
}

export const EMPTY_INSIGHTS: InsightsData = {
  days: {},
  bestStreak: 0,
};

export async function loadInsights(): Promise<InsightsData> {
  try {
    const raw = await AsyncStorage.getItem(INSIGHTS_STORAGE_KEY);
    if (!raw) return EMPTY_INSIGHTS;
    const parsed = JSON.parse(raw) as Partial<InsightsData>;
    return {
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return EMPTY_INSIGHTS;
  }
}

export async function saveInsights(data: InsightsData): Promise<void> {
  try {
    await AsyncStorage.setItem(INSIGHTS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage write errors
  }
}

function isActiveDay(day?: DailyInsight): boolean {
  if (!day) return false;
  return day.listenedSec >= 60 || day.focusSessions > 0 || day.sleepSessions > 0;
}

export function computeCurrentStreak(days: Record<string, DailyInsight>): number {
  const cursor = new Date();
  let streak = 0;

  // If today isn't active yet, check if yesterday keeps the streak alive
  const todayKey = getLocalDateKey(cursor);
  if (!isActiveDay(days[todayKey])) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const key = getLocalDateKey(cursor);
    if (isActiveDay(days[key])) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

export function buildInsightsSummary(data: InsightsData): InsightsSummary {
  const allDays = Object.values(data.days);
  const currentStreak = computeCurrentStreak(data.days);
  const bestStreak = Math.max(data.bestStreak, currentStreak);

  let totalSec = 0;
  let totalFocusSessions = 0;
  let totalFocusMinutes = 0;
  let sleepRatingSum = 0;
  let sleepRatingCount = 0;
  const trackTotals: Partial<Record<TrackId, number>> = {};

  for (const day of allDays) {
    totalSec += day.listenedSec;
    totalFocusSessions += day.focusSessions;
    totalFocusMinutes += day.focusMinutes;

    if (day.sleepQuality) {
      sleepRatingSum += day.sleepQuality;
      sleepRatingCount += 1;
    }

    for (const [id, sec] of Object.entries(day.trackSeconds) as [TrackId, number][]) {
      trackTotals[id] = (trackTotals[id] ?? 0) + sec;
    }
  }

  let topTrackId: TrackId | null = null;
  let topTrackSec = 0;
  for (const [id, sec] of Object.entries(trackTotals) as [TrackId, number][]) {
    if (sec > topTrackSec) {
      topTrackSec = sec;
      topTrackId = id;
    }
  }

  // Rolling 7-day window (oldest -> today)
  const last7Days: DailyInsight[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    const key = getLocalDateKey(d);
    last7Days.push(data.days[key] ?? createEmptyDay(key));
  }

  const today = data.days[getLocalDateKey()];

  return {
    currentStreak,
    bestStreak,
    totalHoursListened: Number((totalSec / 3600).toFixed(1)),
    todayMinutes: Math.round((today?.listenedSec ?? 0) / 60),
    totalFocusSessions,
    totalFocusMinutes,
    avgSleepQuality:
      sleepRatingCount > 0 ? Number((sleepRatingSum / sleepRatingCount).toFixed(1)) : null,
    todaySleepQuality: today?.sleepQuality ?? null,
    topTrackId,
    last7Days,
  };
}