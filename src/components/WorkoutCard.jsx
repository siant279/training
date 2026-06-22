const SPORT_COLORS = {
  bike: '#1D9E75',
  run: '#378ADD',
  swim: '#6E3FA3',
  strength: '#F0903B',
  rest: '#9ca3af',
};

export default function WorkoutCard({ workout, onAccept, onDismiss, onEdit, onDelete }) {
  const isSuggested = workout.status === 'suggested';
  const isCompleted = workout.status === 'completed' || workout.source === 'strava';
  const color = SPORT_COLORS[workout.sport] || '#6b7280';

  return (
    <div className={`workout-card ${isSuggested ? 'suggested' : ''} ${isCompleted ? 'completed' : ''}`} style={{ borderLeftColor: color }}>
      <div className="workout-card-head">
        <span className="sport-badge" style={{ background: color }}>{workout.sport}</span>
        {workout.intensity && <span className="intensity">{workout.intensity}</span>}
        {isSuggested && <span className="tag">Suggested</span>}
      </div>
      <div className="workout-card-body">
        {workout.duration_min > 0 && <strong>{workout.duration_min} min</strong>}
        <p>{workout.description || workout.name || '—'}</p>
      </div>
      <div className="workout-card-actions">
        {isSuggested && onAccept && (
          <button type="button" className="btn small primary" onClick={() => onAccept(workout)}>Accept</button>
        )}
        {isSuggested && onDismiss && (
          <button type="button" className="btn small" onClick={() => onDismiss(workout)}>Dismiss</button>
        )}
        {!isCompleted && onEdit && (
          <button type="button" className="btn small" onClick={() => onEdit(workout)}>Edit</button>
        )}
        {!isCompleted && onDelete && (
          <button type="button" className="btn small" onClick={() => onDelete(workout)}>Delete</button>
        )}
      </div>
    </div>
  );
}
