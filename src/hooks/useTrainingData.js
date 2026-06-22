import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { buildLoadSeries, computeLoadPoints } from '../utils/loadModel';
import { computeAthleteProfile } from '../utils/athleteProfile';

export function useTrainingData(userId) {
  const [activities, setActivities] = useState([]);
  const [loadSeries, setLoadSeries] = useState([]);
  const [profile, setProfile] = useState(null);
  const [stravaConnection, setStravaConnection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError('');
    try {
      const [actsRes, connRes, profRes] = await Promise.all([
        supabase
          .from('activities')
          .select('*')
          .eq('user_id', userId)
          .order('started_at', { ascending: false }),
        supabase.from('strava_connections').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('athlete_profiles').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      if (actsRes.error) throw actsRes.error;
      const acts = actsRes.data || [];
      setActivities(acts);
      setStravaConnection(connRes.data);
      setProfile(profRes.data?.snapshot || null);

      const series = buildLoadSeries(acts);
      setLoadSeries(series);

      const computed = computeAthleteProfile(acts, series);
      setProfile(computed);

      await supabase.from('athlete_profiles').upsert({
        user_id: userId,
        computed_at: computed.computed_at,
        snapshot: computed,
      });

      if (series.length) {
        const rows = series.map((d) => ({ user_id: userId, ...d }));
        await supabase.from('load_daily').upsert(rows);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadSnapshot = loadSeries.length
    ? loadSeries[loadSeries.length - 1]
    : { base: 0, wear: 0, readiness: 0 };

  return {
    activities,
    loadSeries,
    profile,
    stravaConnection,
    loadSnapshot,
    loading,
    error,
    refresh,
  };
}

export { computeLoadPoints };
