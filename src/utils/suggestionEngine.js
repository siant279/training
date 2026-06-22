/** Weekly workout suggestion engine. */

const SPORT_LABELS = {
  bike: 'ride',
  run: 'run',
  swim: 'swim',
  strength: 'strength',
  rest: 'rest',
};

const INTENSITY_BY_PHASE = {
  recovery: 'Z1',
  easy: 'Z2',
  moderate: 'Z3',
  quality: 'Z4',
};

function weekDates(weekStart) {
  const start = new Date(weekStart + 'T12:00:00');
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function daysUntilRace(raceDate, fromDate) {
  return (new Date(raceDate) - new Date(fromDate)) / 86400000;
}

function getRacePhase(races, weekStart) {
  const upcoming = (races || [])
    .filter((r) => r.race_date >= weekStart)
    .sort((a, b) => a.race_date.localeCompare(b.race_date));
  if (!upcoming.length) return { mode: 'maintenance', race: null, weeksOut: null };

  const aRace = upcoming.find((r) => r.priority === 'A') || upcoming[0];
  const weeksOut = daysUntilRace(aRace.race_date, weekStart) / 7;

  if (weeksOut <= 1) return { mode: 'taper', race: aRace, weeksOut };
  if (weeksOut <= 4) return { mode: 'peak', race: aRace, weeksOut };
  if (weeksOut <= 8) return { mode: 'build', race: aRace, weeksOut };
  return { mode: 'base', race: aRace, weeksOut };
}

function sportTargets(settings, phase, race) {
  const defaults = { bike: 40, run: 35, strength: 15, swim: 10 };
  const mix = { ...defaults, ...(settings?.sport_mix || {}) };

  if (phase.mode === 'maintenance') return mix;

  const raceSport = {
    mtb: { bike: 55, run: 20, strength: 15, swim: 10 },
    gravel: { bike: 55, run: 25, strength: 12, swim: 8 },
    trail_run: { bike: 20, run: 55, strength: 15, swim: 10 },
    offroad_tri: { bike: 35, run: 30, strength: 10, swim: 25 },
  };
  const bias = raceSport[race?.race_type] || mix;
  if (phase.mode === 'taper') {
    return { bike: bias.bike * 0.7, run: bias.run * 0.7, strength: 8, swim: bias.swim * 0.7 };
  }
  return bias;
}

function describeWorkout(sport, duration, intensity, phase) {
  const templates = {
    bike: {
      Z2: `${duration}min Z2 gravel/trail ride — aerobic base`,
      Z3: `${duration}min tempo ride — sustained effort`,
      Z4: `${duration}min intervals ride — quality session`,
      Z1: `${duration}min easy spin — recovery`,
    },
    run: {
      Z2: `${duration}min Z2 trail run — aerobic base`,
      Z3: `${duration}min tempo run — sustained effort`,
      Z4: `${duration}min hill intervals — quality session`,
      Z1: `${duration}min easy jog — recovery`,
    },
    swim: {
      Z2: `${duration}min easy swim — technique focus`,
    },
    strength: {
      Z2: `${duration}min strength — MTB/trail support`,
    },
    rest: {
      Z1: 'Rest day — recovery',
    },
  };
  const t = templates[sport]?.[intensity] || `${duration}min ${sport}`;
  if (phase.mode === 'taper') return t.replace('quality', 'easy').replace('intervals', 'easy');
  return t;
}

export function generateWeeklySuggestions({
  weekStart,
  profile,
  loadSnapshot,
  races = [],
  availability = [],
  settings = {},
  existingPlanned = [],
  existingCompleted = [],
}) {
  const dates = weekDates(weekStart);
  const phase = getRacePhase(races, weekStart);
  const readiness = loadSnapshot?.readiness ?? profile?.current_readiness ?? 0;
  const wear = loadSnapshot?.wear ?? profile?.current_wear ?? 0;

  const maxWeeklyMin =
    ((settings.weekly_hours_max ?? settings.weekly_hours_min ?? 9) || 9) * 60;
  const availByDay = Object.fromEntries(
    (availability.length ? availability : defaultAvailability()).map((a) => [
      a.day_of_week,
      a.max_minutes,
    ])
  );

  const occupied = new Set([
    ...existingPlanned.map((w) => w.workout_date),
    ...existingCompleted.map((a) => (a.started_at || '').slice(0, 10)),
  ]);

  let volumeFactor = 1;
  let defaultIntensity = 'Z2';
  if (readiness < -25 || wear > (profile?.current_base || 50) * 1.2) {
    volumeFactor = 0.7;
    defaultIntensity = 'Z1';
  } else if (readiness > 10 && phase.mode === 'maintenance') {
    volumeFactor = 1;
    defaultIntensity = 'Z2';
  }
  if (phase.mode === 'taper') volumeFactor = 0.65;

  const targets = sportTargets(settings, phase, phase.race);
  const totalTarget = maxWeeklyMin * volumeFactor;
  const sportMinutes = {
    bike: Math.round((totalTarget * targets.bike) / 100),
    run: Math.round((totalTarget * targets.run) / 100),
    strength: Math.round((totalTarget * targets.strength) / 100),
    swim: Math.round((totalTarget * targets.swim) / 100),
  };

  const suggestions = [];
  const sportQueue = [];

  if (sportMinutes.bike > 0) {
    sportQueue.push({ sport: 'bike', total: sportMinutes.bike, long: true });
  }
  if (sportMinutes.run > 0) {
    sportQueue.push({ sport: 'run', total: sportMinutes.run, long: true });
  }
  if (sportMinutes.strength > 0) {
    sportQueue.push({ sport: 'strength', total: sportMinutes.strength, long: false });
  }
  if (sportMinutes.swim >= 30) {
    sportQueue.push({ sport: 'swim', total: sportMinutes.swim, long: false });
  }

  // Assign long session to weekend day with most availability (Sat/Sun)
  const weekendDays = [6, 0];
  let longAssigned = false;

  for (const item of sportQueue) {
    let remaining = item.total;
    const sessions = item.long ? 2 : 1;
    const longDuration = item.long ? Math.min(120, Math.round(remaining * 0.45)) : remaining;

    for (let s = 0; s < sessions && remaining > 0; s++) {
      const isLong = item.long && !longAssigned && s === 0;
      const duration = isLong ? longDuration : Math.min(75, remaining);
      remaining -= duration;

      let date = null;
      for (let di = 0; di < 7; di++) {
        const d = new Date(weekStart + 'T12:00:00');
        d.setDate(d.getDate() + di);
        const dateStr = d.toISOString().slice(0, 10);
        const dow = d.getDay();
        if (occupied.has(dateStr)) continue;
        const maxMin = availByDay[dow] ?? 60;
        if (duration > maxMin) continue;
        if (isLong && !weekendDays.includes(dow)) continue;
        date = dateStr;
        occupied.add(dateStr);
        if (isLong) longAssigned = true;
        break;
      }
      if (!date) continue;

      const intensity =
        s === 0 && item.sport !== 'strength' && phase.mode !== 'taper' && readiness > -10
          ? phase.mode === 'peak' || phase.mode === 'build'
            ? 'Z4'
            : defaultIntensity
          : defaultIntensity;

      suggestions.push({
        workout_date: date,
        sport: item.sport,
        duration_min: duration,
        intensity,
        description: describeWorkout(item.sport, duration, intensity, phase),
        status: 'suggested',
        source: 'engine',
      });
    }
  }

  // Ensure at least one rest day if wear is high
  if (wear > 80 && !suggestions.some((s) => s.sport === 'rest')) {
    const restDate = dates.find((d) => !occupied.has(d));
    if (restDate) {
      suggestions.push({
        workout_date: restDate,
        sport: 'rest',
        duration_min: 0,
        intensity: 'Z1',
        description: describeWorkout('rest', 0, 'Z1', phase),
        status: 'suggested',
        source: 'engine',
      });
    }
  }

  return suggestions.sort((a, b) => a.workout_date.localeCompare(b.workout_date));
}

function defaultAvailability() {
  return [
    { day_of_week: 0, max_minutes: 45 },
    { day_of_week: 1, max_minutes: 75 },
    { day_of_week: 2, max_minutes: 75 },
    { day_of_week: 3, max_minutes: 75 },
    { day_of_week: 4, max_minutes: 75 },
    { day_of_week: 5, max_minutes: 60 },
    { day_of_week: 6, max_minutes: 45 },
  ];
}

export { getRacePhase, SPORT_LABELS };
