'use client';

import React, { useMemo, useState } from 'react';
import {
  type Activity,
  type TimeFormat,
  formatTimeDisplay,
  groupActivitiesByDate,
  toLocalDateKey,
} from '@noteify/shared';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';

interface CalendarTimelineViewProps {
  activities: Activity[];
  timeFormat?: TimeFormat;
  onSelectEdit: (activity: Activity) => void;
  onToggleComplete: (activityId: string) => void;
  onQuickAddDate: (dateKey: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarTimelineView({
  activities,
  timeFormat = '12h',
  onSelectEdit,
  onToggleComplete,
  onQuickAddDate,
}: CalendarTimelineViewProps) {
  const todayKey = toLocalDateKey(new Date().toISOString());
  const [cursorMonth, setCursorMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const grouped = useMemo(() => groupActivitiesByDate(activities), [activities]);

  const calendarCells = useMemo(() => {
    const year = cursorMonth.getFullYear();
    const month = cursorMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells: Array<{ date: Date; key: string; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i += 1) {
      const cellDate = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      cells.push({
        date: cellDate,
        key: toLocalDateKey(cellDate.toISOString()),
        inMonth: cellDate.getMonth() === month,
      });
    }
    return cells;
  }, [cursorMonth]);

  const selectedDayItems = grouped[selectedDateKey] ?? [];

  const upcomingTimelineKeys = useMemo(() => {
    return Object.keys(grouped)
      .filter((k) => k >= todayKey)
      .sort()
      .slice(0, 8);
  }, [grouped, todayKey]);

  const monthHeading = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(cursorMonth);

  return (
    <div className="calendar-layout">
      <div className="calendar-card">
        <div className="calendar-nav">
          <h3 className="serif-heading" style={{ margin: 0, fontSize: '1.35rem' }}>
            {monthHeading}
          </h3>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              id="cal-prev-month"
              className="btn-icon"
              aria-label="Previous month"
              onClick={() =>
                setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
              }
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              id="cal-today"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const now = new Date();
                setCursorMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDateKey(todayKey);
              }}
            >
              Today
            </button>
            <button
              type="button"
              id="cal-next-month"
              className="btn-icon"
              aria-label="Next month"
              onClick={() =>
                setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
              }
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <div className="calendar-weekdays">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="calendar-weekday">
              {wd}
            </div>
          ))}
        </div>

        <div className="calendar-days">
          {calendarCells.map((cell) => {
            const items = grouped[cell.key] ?? [];
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDateKey;
            return (
              <button
                key={cell.key}
                type="button"
                className={`calendar-day ${!cell.inMonth ? 'is-outside' : ''} ${
                  isToday ? 'is-today' : ''
                } ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setSelectedDateKey(cell.key)}
              >
                <span>{cell.date.getDate()}</span>
                {items.length > 0 && (
                  <span className="day-dots">
                    {items.slice(0, 4).map((act) => (
                      <span
                        key={act.id}
                        className="dot"
                        style={{
                          background: act.completed
                            ? 'var(--accent-sage)'
                            : act.priority === 'urgent'
                            ? 'var(--accent-coral)'
                            : 'var(--accent-amber)',
                        }}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Column: Selected Day Agenda + Chronological Timeline */}
      <div style={{ display: 'grid', gap: '1.15rem' }}>
        <div className="calendar-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>
                Selected date
              </p>
              <h3 className="serif-heading" style={{ margin: '0.2rem 0 0', fontSize: '1.25rem' }}>
                {selectedDateKey}
              </h3>
            </div>
            <button
              type="button"
              id="cal-add-on-date"
              className="btn btn-primary btn-sm"
              onClick={() => onQuickAddDate(selectedDateKey)}
            >
              <Plus size={15} /> Plan here
            </button>
          </div>

          {selectedDayItems.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No deadlines scheduled on this date.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.6rem' }}>
              {selectedDayItems.map((act) => (
                <div
                  key={act.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                    padding: '0.68rem 0.8rem',
                    borderRadius: '11px',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-elevated)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <button
                      type="button"
                      className={`check-circle ${act.completed ? 'is-checked' : ''}`}
                      onClick={() => onToggleComplete(act.id)}
                      aria-label="Toggle completed"
                    >
                      {act.completed && <Check size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectEdit(act)}
                      style={{
                        border: 0,
                        background: 'transparent',
                        padding: 0,
                        textAlign: 'left',
                        fontWeight: 600,
                        fontSize: '0.89rem',
                        textDecoration: act.completed ? 'line-through' : 'none',
                      }}
                    >
                      {act.title}
                    </button>
                  </div>
                  <span className="mono-text" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {formatTimeDisplay(act.deadline, timeFormat)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="calendar-card">
          <p className="eyebrow">Horizon timeline</p>
          {upcomingTimelineKeys.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Upcoming dates will line up here chronologically.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.9rem' }}>
              {upcomingTimelineKeys.map((dateKey) => (
                <div key={dateKey}>
                  <div
                    className="mono-text"
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: dateKey === todayKey ? 'var(--accent-coral)' : 'var(--text-muted)',
                      marginBottom: '0.35rem',
                    }}
                  >
                    {dateKey === todayKey ? `Today · ${dateKey}` : dateKey}
                  </div>
                  <div style={{ display: 'grid', gap: '0.4rem', paddingLeft: '0.75rem', borderLeft: '2px solid var(--border-subtle)' }}>
                    {(grouped[dateKey] ?? []).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectEdit(item)}
                        style={{
                          border: 0,
                          background: 'transparent',
                          padding: '0.2rem 0',
                          textAlign: 'left',
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          fontSize: '0.86rem',
                        }}
                      >
                        <span style={{ textDecoration: item.completed ? 'line-through' : 'none' }}>
                          {item.title}
                        </span>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.77rem' }}>
                          {formatTimeDisplay(item.deadline, timeFormat)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
