import {
  LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

export default function FitnessChart({ data, days = 90 }) {
  const slice = data.slice(-days);
  if (!slice.length) {
    return <div className="empty">No load history yet — connect Strava and sync.</div>;
  }

  return (
    <div className="chart-card">
      <h3>Base, Wear & Readiness (last {days} days)</h3>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={slice}>
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="base" stroke="#1D9E75" dot={false} name="Base" />
          <Line type="monotone" dataKey="wear" stroke="#D85A30" dot={false} name="Wear" />
          <Line type="monotone" dataKey="readiness" stroke="#378ADD" dot={false} name="Readiness" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
