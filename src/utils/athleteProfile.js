/** Derive athlete profile from activity history. */

const MS_DAY = 86400000;

function daysAgo(dateStr, ref = new Date()) {
  return (ref - new Date(dateStr)) / MS_DAY;
}

export function computeAthleteProfile(activities, loadSeries = []) {
  const now = new Date();
  const recent = activities.filter((a) => daysAgo(a.started_at, now) <= 84);
  const last12w = activities.filter((a) => daysAgo(a.started_at, now) <= 84);

  const sportMinutes = { bike: 0, run: 0, swim: 0, strength: 0, other: 0 };
  for (const a of last12w) {
    const sport = a.sport || 'other';
    const mins = (a.duration_s || 0) / 60;
    if (sportMinutes[sport] !== undefined) sportMinutes[sport] += mins;
    else sportMinutes.other += mins;
  }

  const totalMins = Object.values(sportMinutes).reduce((s, v) => s + v, 0) || 1;
  const sportMix = Object.fromEntries(
    Object.entries(sportMinutes).map(([k, v]) => [k, Math.round((v / totalMins) * 100)])
  );

  const weeklyVolumes = [];
  for (let w = 0; w < 12; w++) {
    const start = now.getTime() - (w + 1) * 7 * MS_DAY;
    const end = now.getTime() - w * 7 * MS_DAY;
    const weekActs = last12w.filter((a) => {
      const t = new Date(a.started_at).getTime();
      return t >= start && t < end;
    });
    const hours = weekActs.reduce((s, a) => s + (a.duration_s || 0), 0) / 3600;
    weeklyVolumes.unshift(Math.round(hours * 10) / 10);
  }

  const dayCounts = Array(7).fill(0);
  for (const a of recent) {
    dayCounts[new Date(a.started_at).getDay()] += 1;
  }
  const preferredDays = dayCounts
    .map((count, day) => ({ day, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((d) => d.day);

  const longestBySport = {};
  for (const sport of ['bike', 'run', 'swim', 'strength']) {
    const maxDur = recent
      .filter((a) => a.sport === sport)
      .reduce((m, a) => Math.max(m, a.duration_s || 0), 0);
    longestBySport[sport] = Math.round(maxDur / 60);
  }

  const latest = loadSeries.length ? loadSeries[loadSeries.length - 1] : null;

  return {
    computed_at: now.toISOString(),
    activity_count: activities.length,
    sport_mix: sportMix,
    avg_weekly_hours: Math.round((weeklyVolumes.reduce((a, b) => a + b, 0) / 12) * 10) / 10,
    weekly_volume_trend: weeklyVolumes,
    preferred_training_days: preferredDays,
    longest_session_min: longestBySport,
    current_base: latest?.base ?? 0,
    current_wear: latest?.wear ?? 0,
    current_readiness: latest?.readiness ?? 0,
  };
}
