import { describe, it, expect } from 'vitest';
import {
  normalizeSport,
  computeLoadPoints,
  groupDailyLoads,
  computeBaseWearReadiness,
} from './loadModel.js';

describe('loadModel', () => {
  it('normalizes Strava sport types', () => {
    expect(normalizeSport('GravelRide')).toBe('bike');
    expect(normalizeSport('TrailRun')).toBe('run');
    expect(normalizeSport('WeightTraining')).toBe('strength');
  });

  it('uses suffer_score when available', () => {
    const load = computeLoadPoints({
      duration_s: 3600,
      sport: 'bike',
      raw: { suffer_score: 85 },
    });
    expect(load).toBe(85);
  });

  it('estimates load from duration when no suffer score', () => {
    const load = computeLoadPoints({
      duration_s: 3600,
      sport: 'run',
      avg_hr: 150,
    });
    expect(load).toBeGreaterThan(40);
    expect(load).toBeLessThan(120);
  });

  it('computes rising base after consistent training', () => {
    const days = Array.from({ length: 14 }, (_, i) => ({
      date: `2025-01-${String(i + 1).padStart(2, '0')}`,
      daily_load: 80,
    }));
    const series = computeBaseWearReadiness(days);
    expect(series[13].base).toBeGreaterThan(series[0].base);
    expect(series[13].wear).toBeGreaterThan(0);
  });

  it('groups activities by date', () => {
    const grouped = groupDailyLoads([
      { started_at: '2025-06-01T08:00:00Z', load_points: 50, sport: 'run' },
      { started_at: '2025-06-01T18:00:00Z', load_points: 30, sport: 'bike' },
      { started_at: '2025-06-02T08:00:00Z', load_points: 40, sport: 'bike' },
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].daily_load).toBe(80);
  });
});
