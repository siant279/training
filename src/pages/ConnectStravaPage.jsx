import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTrainingData } from '../hooks/useTrainingData';
import { getSupabaseFunctionsUrl, invokeFunction } from '../lib/supabase';

export default function ConnectStravaPage() {
  const { session } = useAuth();
  const { stravaConnection, loading, refresh } = useTrainingData(session?.user?.id);
  const [params] = useSearchParams();
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (params.get('strava') === 'connected') {
      setMsg('Strava connected successfully.');
    }
    if (params.get('strava') === 'error') {
      setErr(params.get('message') || 'Strava connection failed.');
    }
  }, [params]);

  function connectStrava() {
    const fnUrl = getSupabaseFunctionsUrl();
    if (!fnUrl || fnUrl === '/functions/v1') {
      setErr('Supabase not configured. Add VITE_SUPABASE_URL to .env');
      return;
    }
    window.location.href = `${fnUrl}/strava-oauth/authorize?user_id=${session.user.id}`;
  }

  async function syncNow() {
    setSyncing(true);
    setErr('');
    setMsg('');
    try {
      const result = await invokeFunction('strava-sync', { body: { full: false } });
      setMsg(`Synced ${result.synced || 0} activities.`);
      await refresh();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSyncing(false);
    }
  }

  async function fullSync() {
    setSyncing(true);
    setErr('');
    setMsg('');
    try {
      const result = await invokeFunction('strava-sync', { body: { full: true } });
      setMsg(`Full sync: ${result.synced || 0} activities imported.`);
      await refresh();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSyncing(false);
    }
  }

  if (loading) return <div className="center">Loading…</div>;

  return (
    <div>
      <h1>Strava</h1>
      <div className="card">
        {stravaConnection ? (
          <>
            <p>Connected as Strava athlete <strong>{stravaConnection.strava_athlete_id}</strong></p>
            <p className="muted">
              Last sync: {stravaConnection.last_sync_at
                ? new Date(stravaConnection.last_sync_at).toLocaleString()
                : 'Never'}
            </p>
            <div className="row-actions">
              <button type="button" className="btn primary" onClick={syncNow} disabled={syncing}>
                {syncing ? 'Syncing…' : 'Sync now'}
              </button>
              <button type="button" className="btn" onClick={fullSync} disabled={syncing}>
                Full history sync
              </button>
            </div>
          </>
        ) : (
          <>
            <p>Connect your Strava account to import activity history and build your athlete profile.</p>
            <button type="button" className="btn primary" onClick={connectStrava}>
              Connect Strava
            </button>
          </>
        )}
        {msg && <div className="toast small">{msg}</div>}
        {err && <div className="error">{err}</div>}
      </div>

      <div className="card">
        <h2>Setup</h2>
        <ol className="setup-list">
          <li>Create a Strava API app at strava.com/settings/api</li>
          <li>Deploy Supabase Edge Functions (<code>strava-oauth</code>, <code>strava-sync</code>)</li>
          <li>Set secrets: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET, APP_URL</li>
          <li>Run <code>supabase/schema.sql</code> in your Supabase project</li>
        </ol>
      </div>
    </div>
  );
}
