import { describe, it, expect } from 'vitest';
import { generateWeeklySuggestions, getRacePhase } from './suggestionEngine.js';

describe('suggestionEngine', () => {
  it('returns maintenance suggestions without races', () => {
    const suggestions = generateWeeklySuggestions({
      weekStart: '2025-06-16',
      profile: { current_readiness: 5, current_base: 50, current_wear: 45 },
      loadSnapshot: { readiness: 5, wear: 45, base: 50 },
      settings: { weekly_hours_max: 9 },
    });
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every((s) => s.status === 'suggested')).toBe(true);
  });

  it('detects taper phase near A race', () => {
    const phase = getRacePhase(
      [{ race_date: '2025-06-20', priority: 'A', race_type: 'gravel' }],
      '2025-06-16'
    );
    expect(phase.mode).toBe('taper');
  });

  it('suggests recovery when readiness is very low', () => {
    const suggestions = generateWeeklySuggestions({
      weekStart: '2025-06-16',
      profile: { current_readiness: -30, current_base: 60, current_wear: 90 },
      loadSnapshot: { readiness: -30, wear: 90, base: 60 },
      settings: { weekly_hours_max: 9 },
    });
    const totalMin = suggestions.reduce((s, w) => s + w.duration_min, 0);
    expect(totalMin).toBeLessThan(9 * 60);
  });
});
