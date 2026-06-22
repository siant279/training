import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useTrainingData } from '../hooks/useTrainingData';
import { supabase } from '../lib/supabase';
import WeekCalendar from '../components/WeekCalendar';
import { generateWeeklySuggestions } from '../utils/suggestionEngine';

function startOfWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function shiftWeek(weekStart, delta) {
  const d = new Date(weekStart + 'T12:00:00');
  d.setDate(d.getDate() + delta * 7);
  return d.toISOString().slice(0, 10);
}

export default function WeekPlannerPage() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const { activities, profile, loadSnapshot, loading, refresh } = useTrainingData(userId);
  const [weekStart, setWeekStart] = useState(startOfWeek());
  const [planned, setPlanned] = useState([]);
  const [races, setRaces] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [settings, setSettings] = useState({});
  const [editWorkout, setEditWorkout] = useState(null);
  const [form, setForm] = useState({ sport: 'bike', duration_min: 60, intensity: 'Z2', description: '' });
  const [busy, setBusy] = useState(false);

  const weekEnd = useMemo(() => {
    const d = new Date(weekStart + 'T12:00:00');
    d.setDate(d.getDate() + 6);
    return d.toISOString().slice(0, 10);
  }, [weekStart]);

  const loadWeekData = useCallback(async () => {
    if (!userId) return;
    const [planRes, raceRes, availRes, setRes] = await Promise.all([
      supabase.from('planned_workouts').select('*').eq('user_id', userId)
        .gte('workout_date', weekStart).lte('workout_date', weekEnd),
      supabase.from('races').select('*').eq('user_id', userId).gte('race_date', weekStart),
      supabase.from('availability').select('*').eq('user_id', userId),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    ]);
    setPlanned(planRes.data || []);
    setRaces(raceRes.data || []);
    setAvailability(availRes.data || []);
    setSettings(setRes.data || {});
  }, [userId, weekStart, weekEnd]);

  useEffect(() => { loadWeekData(); }, [loadWeekData]);

  const completedInWeek = useMemo(() =>
    activities.filter((a) => {
      const d = a.started_at?.slice(0, 10);
      return d >= weekStart && d <= weekEnd;
    }).map((a) => ({
      id: a.id,
      workout_date: a.started_at.slice(0, 10),
      sport: a.sport,
      duration_min: Math.round((a.duration_s || 0) / 60),
      intensity: '',
      description: a.name,
      status: 'completed',
      source: 'strava',
    })),
  [activities, weekStart, weekEnd]);

  const itemsByDate = useMemo(() => {
    const map = {};
    for (const w of [...completedInWeek, ...planned.filter((p) => p.status !== 'dismissed')]) {
      
      const date = w.workout_date;
      if (!map[date]) map[date] = [];
      map[date].push(w);
    }
    return map;
  }, [completedInWeek, planned]);

  async function generateSuggestions() {
    setBusy(true);
    const suggestions = generateWeeklySuggestions({
      weekStart,
      profile,
      loadSnapshot,
      races,
      availability,
      settings,
      existingPlanned: planned.filter((p) => p.status !== 'suggested'),
      existingCompleted: completedInWeek,
    });
    await supabase.from('planned_workouts').delete().eq('user_id', userId)
      .eq('status', 'suggested').gte('workout_date', weekStart).lte('workout_date', weekEnd);
    if (suggestions.length) {
      await supabase.from('planned_workouts').insert(
        suggestions.map((s) => ({ ...s, user_id: userId }))
      );
    }
    await loadWeekData();
    setBusy(false);
  }

  async function acceptWorkout(w) {
    if (!w.id) return;
    await supabase.from('planned_workouts').update({ status: 'planned' }).eq('id', w.id);
    await loadWeekData();
  }

  async function dismissWorkout(w) {
    if (!w.id) return;
    await supabase.from('planned_workouts').update({ status: 'dismissed' }).eq('id', w.id);
    await loadWeekData();
  }

  async function deleteWorkout(w) {
    if (!w.id) return;
    await supabase.from('planned_workouts').delete().eq('id', w.id);
    await loadWeekData();
  }

  async function saveWorkout(e) {
    e.preventDefault();
    const payload = {
      user_id: userId,
      workout_date: editWorkout?.workout_date || weekStart,
      sport: form.sport,
      duration_min: Number(form.duration_min),
      intensity: form.intensity,
      description: form.description,
      status: 'planned',
      source: 'manual',
    };
    if (editWorkout?.id) {
      await supabase.from('planned_workouts').update(payload).eq('id', editWorkout.id);
    } else {
      await supabase.from('planned_workouts').insert(payload);
    }
    setEditWorkout(null);
    await loadWeekData();
  }

  function openEdit(w) {
    setEditWorkout(w);
    setForm({
      sport: w.sport,
      duration_min: w.duration_min,
      intensity: w.intensity || 'Z2',
      description: w.description || '',
    });
  }

  if (loading) return <div className="center">Loading…</div>;

  return (
    <div>
      <div className="page-head">
        <h1>Weekly plan</h1>
        <div className="week-nav">
          <button type="button" className="btn" onClick={() => setWeekStart(shiftWeek(weekStart, -1))}>← Prev</button>
          <span>{weekStart} — {weekEnd}</span>
          <button type="button" className="btn" onClick={() => setWeekStart(shiftWeek(weekStart, 1))}>Next →</button>
        </div>
      </div>

      <div className="planner-sidebar card">
        <div className="stat-row">
          <span>Base: <strong>{loadSnapshot.base}</strong></span>
          <span>Wear: <strong>{loadSnapshot.wear}</strong></span>
          <span>Readiness: <strong>{loadSnapshot.readiness}</strong></span>
        </div>
        <div className="row-actions">
          <button type="button" className="btn primary" onClick={generateSuggestions} disabled={busy}>
            {busy ? 'Generating…' : 'Generate suggestions'}
          </button>
          <button type="button" className="btn" onClick={() => { setEditWorkout({ workout_date: weekStart }); setForm({ sport: 'bike', duration_min: 60, intensity: 'Z2', description: '' }); }}>
            Add workout
          </button>
        </div>
      </div>

      <WeekCalendar
        weekStart={weekStart}
        itemsByDate={itemsByDate}
        onAccept={acceptWorkout}
        onDismiss={dismissWorkout}
        onEdit={openEdit}
        onDelete={deleteWorkout}
      />

      {editWorkout && (
        <div className="modal-backdrop" onClick={() => setEditWorkout(null)}>
          <form className="modal card" onClick={(e) => e.stopPropagation()} onSubmit={saveWorkout}>
            <h2>{editWorkout.id ? 'Edit workout' : 'Add workout'}</h2>
            <label className="field">
              Date
              <input type="date" value={editWorkout.workout_date || weekStart}
                onChange={(e) => setEditWorkout({ ...editWorkout, workout_date: e.target.value })} />
            </label>
            <label className="field">
              Sport
              <select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })}>
                <option value="bike">Bike</option>
                <option value="run">Run</option>
                <option value="swim">Swim</option>
                <option value="strength">Strength</option>
                <option value="rest">Rest</option>
              </select>
            </label>
            <label className="field">
              Duration (min)
              <input type="number" value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} />
            </label>
            <label className="field">
              Intensity
              <select value={form.intensity} onChange={(e) => setForm({ ...form, intensity: e.target.value })}>
                <option value="Z1">Z1 — Recovery</option>
                <option value="Z2">Z2 — Easy</option>
                <option value="Z3">Z3 — Tempo</option>
                <option value="Z4">Z4 — Threshold</option>
              </select>
            </label>
            <label className="field">
              Description
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            <div className="row-actions">
              <button type="submit" className="btn primary">Save</button>
              <button type="button" className="btn" onClick={() => setEditWorkout(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
