const SPORT_FACTORS: Record<string, number> = {
  bike: 1.0, run: 1.2, swim: 1.1, strength: 0.6, other: 0.8,
};

const STRAVA_SPORT_MAP: Record<string, string> = {
  Ride: 'bike', VirtualRide: 'bike', MountainBikeRide: 'bike', GravelRide: 'bike',
  EBikeRide: 'bike', Run: 'run', TrailRun: 'run', VirtualRun: 'run',
  Swim: 'swim', WeightTraining: 'strength', Workout: 'strength', Crossfit: 'strength',
};

export function normalizeSport(stravaType: string): string {
  return STRAVA_SPORT_MAP[stravaType] || 'other';
}

export function computeLoadPoints(activity: Record<string, unknown>): number {
  const raw = (activity.raw || {}) as Record<string, unknown>;
  if (raw.suffer_score) return Number(raw.suffer_score);
  if (raw.relative_effort) return Number(raw.relative_effort);

  const durationHours = (Number(activity.duration_s) || 0) / 3600;
  if (durationHours <= 0) return 0;

  const sport = String(activity.sport || 'other');
  const factor = SPORT_FACTORS[sport] || SPORT_FACTORS.other;
  const hr = Number(activity.avg_hr || raw.average_heartrate || 0);
  const intensity = hr ? Math.min(1.5, Math.max(0.6, hr / 140)) : 1.0;
  return Math.round(durationHours * 50 * factor * intensity);
}

const BASE_DECAY = 1 - Math.exp(-1 / 42);
const WEAR_DECAY = 1 - Math.exp(-1 / 7);

export function computeBaseWearReadiness(dailyLoads: { date: string; daily_load: number }[]) {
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
