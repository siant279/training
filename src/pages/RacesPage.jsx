import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';

const RACE_TYPES = [
  { value: 'mtb', label: 'Mountain bike' },
  { value: 'gravel', label: 'Gravel' },
  { value: 'trail_run', label: 'Trail run' },
  { value: 'offroad_tri', label: 'Off-road triathlon' },
];

export default function RacesPage() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [races, setRaces] = useState([]);
  const [form, setForm] = useState({
    name: '', race_date: '', race_type: 'gravel', priority: 'B', notes: '',
  });
  const [err, setErr] = useState('');

  async function load() {
    const { data } = await supabase.from('races').select('*').eq('user_id', userId).order('race_date');
    setRaces(data || []);
  }

  useEffect(() => { if (userId) load(); }, [userId]);

  async function onSubmit(e) {
    e.preventDefault();
    setErr('');
    if (!form.name || !form.race_date) {
      setErr('Name and date required');
      return;
    }
    const { error } = await supabase.from('races').insert({ ...form, user_id: userId });
    if (error) setErr(error.message);
    else {
      setForm({ name: '', race_date: '', race_type: 'gravel', priority: 'B', notes: '' });
      load();
    }
  }

  async function removeRace(id) {
    await supabase.from('races').delete().eq('id', id);
    load();
  }

  return (
    <div>
      <h1>Races</h1>
      <div className="card">
        <h2>Add race</h2>
        <form className="grid" onSubmit={onSubmit}>
          <label className="field">
            Name
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="field">
            Date
            <input type="date" value={form.race_date} onChange={(e) => setForm({ ...form, race_date: e.target.value })} />
          </label>
          <label className="field">
            Type
            <select value={form.race_type} onChange={(e) => setForm({ ...form, race_type: e.target.value })}>
              {RACE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
          <label className="field">
            Priority
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="A">A — Primary goal</option>
              <option value="B">B — Important</option>
              <option value="C">C — Training race</option>
            </select>
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            Notes
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          {err && <div className="error" style={{ gridColumn: '1 / -1' }}>{err}</div>}
          <button type="submit" className="btn primary">Add race</button>
        </form>
      </div>

      <div className="card">
        <h2>Upcoming races</h2>
        {races.length === 0 ? (
          <p className="muted">No races scheduled. Add one to get race-aware training suggestions.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Date</th><th>Name</th><th>Type</th><th>Priority</th><th></th></tr>
            </thead>

            <tbody>
              {races.map((r) => (
                <tr key={r.id}>
                  <td>{r.race_date}</td>
                  <td>{r.name}</td>
                  <td>{r.race_type}</td>
                  <td>{r.priority}</td>
                  <td><button type="button" className="link" onClick={() => removeRace(r.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
