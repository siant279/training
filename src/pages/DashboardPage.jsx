import { useAuth } from '../hooks/useAuth';
import { useTrainingData } from '../hooks/useTrainingData';
import FitnessChart from '../components/FitnessChart';
import { Link } from 'react-router-dom';

export default function DashboardPage() {
  const { session } = useAuth();
  const { activities, loadSeries, profile, stravaConnection, loadSnapshot, loading, error } =
    useTrainingData(session?.user?.id);

  if (loading) return <div className="center">Loading profile…</div>;

  return (
    <div>
      <div className="page-head">
        <h1>Dashboard</h1>
        {!stravaConnection && (
          <Link to="/strava" className="btn primary">Connect Strava</Link>
        )}
      </div>
      {error && <div className="error">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Base</span>
          <span className="stat-value">{loadSnapshot.base ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Wear</span>
          <span className="stat-value wear">{loadSnapshot.wear ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Readiness</span>
          <span className="stat-value readiness">{loadSnapshot.readiness ?? 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Avg weekly hrs</span>
          <span className="stat-value">{profile?.avg_weekly_hours ?? '—'}</span>
        </div>
      </div>

      <div className="card">
        <FitnessChart data={loadSeries} />
      </div>

      {profile?.sport_mix && (
        <div className="card">
          <h2>Sport mix (last 12 weeks)</h2>
          <div className="mix-bars">
            {Object.entries(profile.sport_mix).map(([sport, pct]) => (
              pct > 0 && (
                <div key={sport} className="mix-row">
                  <span className="mix-label">{sport}</span>
                  <div className="mix-bar-wrap">
                    <div className="mix-bar" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="mix-pct">{pct}%</span>
                </div>
              )
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h2>Recent activities</h2>
          <span className="muted">{activities.length} synced</span>
        </div>
        {activities.length === 0 ? (
          <p className="muted">No activities yet. <Link to="/strava">Connect Strava</Link> to import your history.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Sport</th>
                <th>Duration</th>
                <th>Load</th>
                <th>Name</th>
              </tr>
            </thead>
            <tbody>
              {activities.slice(0, 20).map((a) => (
                <tr key={a.id}>
                  <td>{a.started_at?.slice(0, 10)}</td>
                  <td>{a.sport}</td>
                  <td>{Math.round((a.duration_s || 0) / 60)} min</td>
                  <td>{Math.round(a.load_points || 0)}</td>
                  <td>{a.name || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
