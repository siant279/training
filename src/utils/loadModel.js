/** Load Points, Base, Wear, Readiness — our own load model terminology. */

export const SPORT_FACTORS = {
  bike: 1.0,
  run: 1.2,
  swim: 1.1,
  strength: 0.6,
  other: 0.8,
};

const STRAVA_SPORT_MAP = {
  Ride: 'bike',
  VirtualRide: 'bike',
  MountainBikeRide: 'bike',
  GravelRide: 'bike',
  EBikeRide: 'bike',
  Run: 'run',
  TrailRun: 'run',
  VirtualRun: 'run',
  Swim: 'swim',
  WeightTraining: 'strength',
  Workout: 'strength',
  Crossfit: 'strength',
};

export function normalizeSport(stravaType) {
  return STRAVA_SPORT_MAP[stravaType] || 'other';
}

export function computeLoadPoints(activity) {
  const raw = activity.raw || {};
  if (raw.suffer_score) return Number(raw.suffer_score);
  if (raw.relative_effort) return Number(raw.relative_effort);

  const durationHours = (activity.duration_s || 0) / 3600;
  if (durationHours <= 0) return 0;

  const sport = activity.sport || 'other';
  const factor = SPORT_FACTORS[sport] || SPORT_FACTORS.other;
  const hr = activity.avg_hr || raw.average_heartrate;
  const intensity = hr ? Math.min(1.5, Math.max(0.6, hr / 140)) : 1.0;

  return Math.round(durationHours * 50 * factor * intensity);
}

export function groupDailyLoads(activities) {
  const byDate = new Map();
  for (const a of activities) {
    const date = (a.started_at || '').slice(0, 10);
    if (!date) continue;
    const load = a.load_points ?? computeLoadPoints(a);
    byDate.set(date, (byDate.get(date) || 0) + load);
  }
  return [...byDate.entries()]
    .map(([date, daily_load]) => ({ date, daily_load }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const BASE_DECAY = 1 - Math.exp(-1 / 42);
const WEAR_DECAY = 1 - Math.exp(-1 / 7);

export function computeBaseWearReadiness(dailyLoads) {
  let base = 0;
  let wear = 0;
  return dailyLoads.map(({ date, daily_load }) => {
    base = base + (daily_load - base) * BASE_DECAY;
    wear = wear + (daily_load - wear) * WEAR_DECAY;
    const roundedBase = Math.round(base * 10) / 10;
    const roundedWear = Math.round(wear * 10) / 10;
    return {
      date,
      daily_load,
      base: roundedBase,
      wear: roundedWear,
      readiness: Math.round((roundedBase - roundedWear) * 10) / 10,
    };
  });
}

export function buildLoadSeries(activities) {
  return computeBaseWearReadiness(groupDailyLoads(activities));
}

export function latestLoadSnapshot(series) {
  if (!series.length) {
    return { base: 0, wear: 0, readiness: 0, date: null };
  }
  const last = series[series.length - 1];
  return { base: last.base, wear: last.wear, readiness: last.readiness, date: last.date };
}
