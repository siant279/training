import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function SettingsPage() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [settings, setSettings] = useState({ weekly_hours_min: 8, weekly_hours_max: 10, sport_mix: {} });
  const [availability, setAvailability] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!userId) return;
    Promise.all([
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('availability').select('*').eq('user_id', userId).order('day_of_week'),
    ]).then(([s, a]) => {
      if (s.data) setSettings(s.data);
      if (a.data?.length) setAvailability(a.data);
    });
  }, [userId]);

  async function save() {
    await supabase.from('user_settings').upsert({ user_id: userId, ...settings });
    for (const row of availability) {
      await supabase.from('availability').upsert({ user_id: userId, ...row });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function updateAvail(dow, max_minutes) {
    setAvailability((prev) => {
      const next = [...prev];
      const idx = next.findIndex((a) => a.day_of_week === dow);
      if (idx >= 0) next[idx] = { ...next[idx], max_minutes: Number(max_minutes) };
      else next.push({ day_of_week: dow, max_minutes: Number(max_minutes) });
      return next.sort((a, b) => a.day_of_week - b.day_of_week);
    });
  }

  function getAvail(dow) {
    return availability.find((a) => a.day_of_week === dow)?.max_minutes ?? 60;
  }

  const mix = settings.sport_mix || { bike: 40, run: 35, strength: 15, swim: 10 };

  return (
    <div>
      <h1>Settings</h1>
      <div className="card">
        <h2>Weekly training budget</h2>
        <div className="grid">
          <label className="field">
            Min hours / week
            <input type="number" step="0.5" value={settings.weekly_hours_min}
              onChange={(e) => setSettings({ ...settings, weekly_hours_min: Number(e.target.value) })} />
          </label>
          <label className="field">
            Max hours / week
            <input type="number" step="0.5" value={settings.weekly_hours_max}
              onChange={(e) => setSettings({ ...settings, weekly_hours_max: Number(e.target.value) })} />
          </label>
        </div>
      </div>

      <div className="card">
        <h2>Daily availability (minutes)</h2>
        <div className="grid">
          {DAY_NAMES.map((name, i) => (
            <label key={i} className="field">
              {name}
              <input type="number" value={getAvail(i)} onChange={(e) => updateAvail(i, e.target.value)} />
            </label>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Maintenance sport mix (%)</h2>
        <p className="muted">Used when no races are on the calendar.</p>
        <div className="grid">
          {['bike', 'run', 'strength', 'swim'].map((sport) => (
            <label key={sport} className="field">
              {sport}
              <input type="number" value={mix[sport] ?? 0}
                onChange={(e) => setSettings({
                  ...settings,
                  sport_mix: { ...mix, [sport]: Number(e.target.value) },
                })} />
            </label>
          ))}
        </div>
      </div>

      <button type="button" className="btn primary" onClick={save}>Save settings</button>
      {saved && <span className="toast small">Saved</span>}
    </div>
  );
}
