import WorkoutCard from './WorkoutCard';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function WeekCalendar({
  weekStart,
  itemsByDate,
  onAccept,
  onDismiss,
  onEdit,
  onDelete,
}) {
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart + 'T12:00:00');
    d.setDate(d.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  return (
    <div className="week-grid">
      {dates.map((date) => {
        const d = new Date(date + 'T12:00:00');
        const items = itemsByDate[date] || [];
        return (
          <div key={date} className="week-day">
            <div className="week-day-head">
              <span className="day-name">{DAY_NAMES[d.getDay()]}</span>
              <span className="day-date">{date.slice(5)}</span>
            </div>
            <div className="week-day-body">
              {items.length === 0 && <div className="day-empty">—</div>}
              {items.map((w) => (
                <WorkoutCard
                  key={w.id || `${date}-${w.sport}-${w.description}`}
                  workout={w}
                  onAccept={onAccept}
                  onDismiss={onDismiss}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
