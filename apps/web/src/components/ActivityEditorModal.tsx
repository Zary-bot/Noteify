'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_SWATCHES,
  REMINDER_OFFSET_PRESETS,
  composeOffsetMinutes,
  formatDeadlineDisplay,
  formatReminderOffsetLabel,
  formatTimeDisplay,
  toLocalDateKey,
  type Activity,
  type ActivityDraftInput,
  type Priority,
  type RecurrenceFrequency,
} from '@noteify/shared';
import { Bell, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Plus, Trash2, X } from 'lucide-react';
import { useNoteify } from '@/context/NoteifyProvider';
import { MarkdownView } from './MarkdownView';

interface ActivityEditorModalProps {
  open: boolean;
  editingActivity: Activity | null;
  initialDateKey?: string | null;
  onClose: () => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const QUICK_TIME_PRESETS = ['09:00', '12:00', '15:00', '18:00', '21:00'] as const;

function toLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toLocalTimeInput(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function parseDateKeyToMonthStart(dateKey: string): Date {
  const [y, m] = dateKey.split('-').map(Number);
  if (Number.isFinite(y) && Number.isFinite(m)) {
    return new Date(y, m - 1, 1);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function parseTimeParts(timeStr: string): { hour24: number; minute: number } {
  const [hRaw, mRaw] = timeStr.split(':').map(Number);
  const hour24 = Number.isFinite(hRaw) ? Math.max(0, Math.min(23, hRaw)) : 9;
  const minute = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, mRaw)) : 0;
  return { hour24, minute };
}

function formatTimeParts(hour24: number, minute: number): string {
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function ActivityEditorModal({
  open,
  editingActivity,
  initialDateKey,
  onClose,
}: ActivityEditorModalProps) {
  if (!open) return null;

  const modalInstanceKey = `${editingActivity?.id ?? 'new'}-${
    editingActivity?.updatedAt ?? initialDateKey ?? 'default'
  }`;

  return (
    <ActivityEditorForm
      key={modalInstanceKey}
      editingActivity={editingActivity}
      initialDateKey={initialDateKey}
      onClose={onClose}
    />
  );
}

function ActivityEditorForm({
  editingActivity,
  initialDateKey,
  onClose,
}: Omit<ActivityEditorModalProps, 'open'>) {
  const { state, saveActivity, saveTag } = useNoteify();
  const timeFormat = state.preferences.timeFormat;

  const activeCategories = state.categories.filter((c) => !c.deletedAt);
  const activeTags = state.tags.filter((t) => !t.deletedAt);

  const [todayKey] = useState(() => toLocalDateInput(new Date()));

  const [title, setTitle] = useState(() => editingActivity?.title ?? '');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const [richNotes, setRichNotes] = useState(() => editingActivity?.richNotes ?? '');
  const [notesPreview, setNotesPreview] = useState(false);

  const [dateStr, setDateStr] = useState(() => {
    if (editingActivity) return toLocalDateInput(new Date(editingActivity.deadline));
    if (initialDateKey) return initialDateKey;
    return toLocalDateInput(new Date(Date.now() + 2 * 3_600_000));
  });
  const [pickerMonth, setPickerMonth] = useState(() => {
    if (editingActivity) {
      return parseDateKeyToMonthStart(toLocalDateInput(new Date(editingActivity.deadline)));
    }
    if (initialDateKey) return parseDateKeyToMonthStart(initialDateKey);
    return parseDateKeyToMonthStart(toLocalDateInput(new Date(Date.now() + 2 * 3_600_000)));
  });
  const [timeStr, setTimeStr] = useState(() => {
    const dt = editingActivity
      ? new Date(editingActivity.deadline)
      : new Date(Date.now() + 2 * 3_600_000);
    return toLocalTimeInput(dt);
  });

  const [priority, setPriority] = useState<Priority>(
    () => editingActivity?.priority ?? 'medium'
  );
  const [categoryId, setCategoryId] = useState<string>(
    () => editingActivity?.categoryId ?? activeCategories[0]?.id ?? ''
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    () => editingActivity?.tagIds ?? []
  );
  const [newTagName, setNewTagName] = useState('');

  const [subtasks, setSubtasks] = useState<
    Array<{ id?: string; title: string; completed: boolean }>
  >(() =>
    editingActivity
      ? editingActivity.subtasks.map((st) => ({
          id: st.id,
          title: st.title,
          completed: st.completed,
        }))
      : []
  );
  const [subtaskDraft, setSubtaskDraft] = useState('');

  const [recurrenceFreq, setRecurrenceFreq] = useState<RecurrenceFrequency>(
    () => editingActivity?.recurrenceRule?.frequency ?? 'none'
  );
  const [recurrenceInterval, setRecurrenceInterval] = useState(
    () => editingActivity?.recurrenceRule?.interval ?? 1
  );

  const [selectedOffsets, setSelectedOffsets] = useState<number[]>(() => {
    if (editingActivity) {
      return Array.from(
        new Set(
          editingActivity.reminders
            .filter((r) => r.enabled)
            .map((r) => r.offsetMinutes)
        )
      ).sort((a, b) => b - a);
    }
    const defaults: number[] = [];
    if (state.preferences.defaultDayReminder) defaults.push(1440);
    if (state.preferences.defaultHourReminder) defaults.push(60);
    return defaults;
  });

  const [customDays, setCustomDays] = useState(0);
  const [customHours, setCustomHours] = useState(2);
  const [customMinutes, setCustomMinutes] = useState(0);

  const calendarCells = useMemo(() => {
    const year = pickerMonth.getFullYear();
    const month = pickerMonth.getMonth();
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
  }, [pickerMonth]);

  const pickerMonthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
      }).format(pickerMonth),
    [pickerMonth]
  );

  const { hour24, minute } = parseTimeParts(timeStr);
  const isPm = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const deadlinePreview = useMemo(() => {
    const dt = new Date(`${dateStr}T${timeStr}`);
    if (Number.isNaN(dt.getTime())) return 'Select a valid date & time';
    return formatDeadlineDisplay(dt.toISOString(), timeFormat);
  }, [dateStr, timeStr, timeFormat]);

  const customOffsetPreviewMinutes = composeOffsetMinutes(
    customDays,
    customHours,
    customMinutes
  );

  const triggerShake = () => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    setIsShaking(false);
    requestAnimationFrame(() => {
      setIsShaking(true);
      shakeTimerRef.current = setTimeout(() => {
        setIsShaking(false);
      }, 460);
    });
  };

  const applyDateShortcut = (daysFromToday: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    const key = toLocalDateInput(d);
    setDateStr(key);
    setPickerMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const handleHour12Change = (nextHour12: number) => {
    const next24 = isPm
      ? nextHour12 === 12
        ? 12
        : nextHour12 + 12
      : nextHour12 === 12
      ? 0
      : nextHour12;
    setTimeStr(formatTimeParts(next24, minute));
  };

  const handleAmPmToggle = (nextPm: boolean) => {
    if (nextPm === isPm) return;
    const next24 = nextPm ? (hour24 + 12) % 24 : (hour24 + 12) % 24;
    setTimeStr(formatTimeParts(next24, minute));
  };

  const toggleOffsetPreset = (minutesBefore: number) => {
    setSelectedOffsets((prev) =>
      prev.includes(minutesBefore)
        ? prev.filter((m) => m !== minutesBefore)
        : [...prev, minutesBefore].sort((a, b) => b - a)
    );
  };

  const handleAddCustomOffset = () => {
    const total = composeOffsetMinutes(customDays, customHours, customMinutes);
    setSelectedOffsets((prev) =>
      prev.includes(total) ? prev : [...prev, total].sort((a, b) => b - a)
    );
  };

  const handleAddSubtask = () => {
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { title: trimmed, completed: false }]);
    setSubtaskDraft('');
  };

  const handleCreateInlineTag = async () => {
    const clean = newTagName.trim();
    if (!clean) return;
    const swatch = CATEGORY_SWATCHES[activeTags.length % CATEGORY_SWATCHES.length];
    const created = await saveTag({ name: clean, color: swatch });
    setSelectedTagIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
    setNewTagName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setTitleError('Please enter an activity title before saving.');
      triggerShake();
      titleInputRef.current?.focus();
      return;
    }

    const parsedDeadline = new Date(`${dateStr}T${timeStr}`);
    if (!dateStr || !timeStr || Number.isNaN(parsedDeadline.getTime())) {
      setTitleError('Please choose a valid due date and time.');
      triggerShake();
      return;
    }

    setTitleError(null);

    const draft: ActivityDraftInput = {
      id: editingActivity?.id,
      title: title.trim(),
      richNotes,
      priority,
      categoryId: categoryId || null,
      tagIds: selectedTagIds,
      deadline: parsedDeadline.toISOString(),
      recurrenceRule:
        recurrenceFreq === 'none'
          ? null
          : {
              frequency: recurrenceFreq,
              interval: Math.max(1, recurrenceInterval),
            },
      subtasks,
      dayReminder: selectedOffsets.includes(1440),
      hourReminder: selectedOffsets.includes(60),
      customReminder: null,
      customReminders: selectedOffsets.map((minutesBefore) => ({
        minutesBefore,
        enabled: true,
      })),
    };

    await saveActivity(draft);
    onClose();
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-panel ${isShaking ? 'is-shaking' : ''}`}>
        <div className="modal-header">
          <div>
            <p className="eyebrow">
              {editingActivity ? 'Update activity' : 'New deadline'}
            </p>
            <h2
              id="activity-modal-heading"
              className="serif-heading"
              style={{ margin: 0, fontSize: '1.6rem' }}
            >
              {editingActivity ? 'Edit activity & notes' : 'Plan an activity'}
            </h2>
          </div>
          <button
            type="button"
            id="activity-modal-close"
            className="btn-icon"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <form id="activity-editor-form" className="form-stack" noValidate onSubmit={handleSubmit}>
          <div>
            <label className="field-label" htmlFor="activity-title-input">
              Activity title <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              ref={titleInputRef}
              id="activity-title-input"
              className={`input ${titleError ? 'is-invalid' : ''}`}
              maxLength={140}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? 'activity-title-error' : undefined}
              placeholder="e.g. Submit architecture review brief"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError && e.target.value.trim()) {
                  setTitleError(null);
                }
              }}
            />
            {titleError && (
              <p id="activity-title-error" className="field-error-msg" role="alert">
                {titleError}
              </p>
            )}
          </div>

          {/* Visual Date & Time Picker */}
          <div className="picker-card">
            <div className="picker-header">
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <CalendarIcon size={15} style={{ color: 'var(--accent-coral)' }} />
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Due date & time</span>
              </div>
              <span className="badge badge-coral mono-text">{deadlinePreview}</span>
            </div>

            {/* Quick Date Shortcuts */}
            <div className="picker-shortcuts">
              <button
                type="button"
                id="date-shortcut-today"
                className="filter-pill"
                style={{ fontSize: '0.75rem', padding: '0.26rem 0.65rem' }}
                onClick={() => applyDateShortcut(0)}
              >
                Today
              </button>
              <button
                type="button"
                id="date-shortcut-tomorrow"
                className="filter-pill"
                style={{ fontSize: '0.75rem', padding: '0.26rem 0.65rem' }}
                onClick={() => applyDateShortcut(1)}
              >
                Tomorrow
              </button>
              <button
                type="button"
                id="date-shortcut-nextweek"
                className="filter-pill"
                style={{ fontSize: '0.75rem', padding: '0.26rem 0.65rem' }}
                onClick={() => applyDateShortcut(7)}
              >
                +1 Week
              </button>
            </div>

            {/* Interactive Calendar Month Grid */}
            <div>
              <div className="picker-header" style={{ marginBottom: '0.45rem' }}>
                <button
                  type="button"
                  id="picker-prev-month"
                  className="btn-icon"
                  style={{ width: 30, height: 30 }}
                  aria-label="Previous month"
                  onClick={() =>
                    setPickerMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                  }
                >
                  <ChevronLeft size={15} />
                </button>
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{pickerMonthLabel}</span>
                <button
                  type="button"
                  id="picker-next-month"
                  className="btn-icon"
                  style={{ width: 30, height: 30 }}
                  aria-label="Next month"
                  onClick={() =>
                    setPickerMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                  }
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="mini-cal-weekdays">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="mini-cal-weekday">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="mini-cal-grid">
                {calendarCells.map((cell) => {
                  const isSelected = cell.key === dateStr;
                  const isToday = cell.key === todayKey;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`mini-cal-day ${!cell.inMonth ? 'is-outside' : ''} ${
                        isToday ? 'is-today' : ''
                      } ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setDateStr(cell.key);
                        if (!cell.inMonth) {
                          setPickerMonth(
                            new Date(cell.date.getFullYear(), cell.date.getMonth(), 1)
                          );
                        }
                      }}
                    >
                      {cell.date.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive 12h / 24h Time Picker */}
            <div
              style={{
                paddingTop: '0.65rem',
                borderTop: '1px solid var(--border-subtle)',
                display: 'grid',
                gap: '0.55rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 600 }}>
                  <Clock size={14} style={{ color: 'var(--accent-coral)' }} />
                  Time ({timeFormat === '24h' ? '24-hour' : '12-hour'})
                </span>

                <div className="time-picker-controls">
                  {timeFormat === '24h' ? (
                    <select
                      id="activity-time-hour-24"
                      className="select"
                      aria-label="Hour (24-hour)"
                      value={hour24}
                      onChange={(e) => setTimeStr(formatTimeParts(Number(e.target.value), minute))}
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      id="activity-time-hour-12"
                      className="select"
                      aria-label="Hour (12-hour)"
                      value={hour12}
                      onChange={(e) => handleHour12Change(Number(e.target.value))}
                    >
                      {Array.from({ length: 12 }, (_, idx) => {
                        const h = idx + 1;
                        return (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        );
                      })}
                    </select>
                  )}

                  <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>:</span>

                  <select
                    id="activity-time-minute"
                    className="select"
                    aria-label="Minute"
                    value={minute}
                    onChange={(e) => setTimeStr(formatTimeParts(hour24, Number(e.target.value)))}
                  >
                    {Array.from({ length: 60 }, (_, m) => (
                      <option key={m} value={m}>
                        {String(m).padStart(2, '0')}
                      </option>
                    ))}
                  </select>

                  {timeFormat === '12h' && (
                    <div className="ampm-toggle" role="group" aria-label="AM or PM">
                      <button
                        type="button"
                        id="activity-time-am"
                        className={`ampm-btn ${!isPm ? 'is-active' : ''}`}
                        onClick={() => handleAmPmToggle(false)}
                      >
                        AM
                      </button>
                      <button
                        type="button"
                        id="activity-time-pm"
                        className={`ampm-btn ${isPm ? 'is-active' : ''}`}
                        onClick={() => handleAmPmToggle(true)}
                      >
                        PM
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="picker-shortcuts">
                {QUICK_TIME_PRESETS.map((preset) => {
                  const presetIso = new Date(`${dateStr}T${preset}`).toISOString();
                  const label = formatTimeDisplay(presetIso, timeFormat);
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={`filter-pill ${timeStr === preset ? 'is-active' : ''}`}
                      style={{ fontSize: '0.74rem', padding: '0.24rem 0.6rem' }}
                      onClick={() => setTimeStr(preset)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="form-row-3">
            <div>
              <label className="field-label" htmlFor="activity-priority-select">
                Priority
              </label>
              <select
                id="activity-priority-select"
                className="select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="activity-category-select">
                Category
              </label>
              <select
                id="activity-category-select"
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Uncategorized</option>
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="activity-recurrence-select">
                Recurring
              </label>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <select
                  id="activity-recurrence-select"
                  className="select"
                  value={recurrenceFreq}
                  onChange={(e) => setRecurrenceFreq(e.target.value as RecurrenceFrequency)}
                >
                  <option value="none">None</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
                {recurrenceFreq !== 'none' && (
                  <input
                    id="activity-recurrence-interval"
                    type="number"
                    min={1}
                    max={99}
                    className="input"
                    style={{ width: '64px', padding: '0.5rem 0.55rem' }}
                    title="Repeat interval"
                    value={recurrenceInterval}
                    onChange={(e) => setRecurrenceInterval(Number(e.target.value) || 1)}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Rich Notes (Markdown) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="field-label" htmlFor="activity-notes-input" style={{ margin: 0 }}>
                Rich notes <span className="field-hint">(Markdown supported)</span>
              </label>
              <button
                type="button"
                id="toggle-markdown-preview"
                className="btn btn-ghost btn-sm"
                onClick={() => setNotesPreview((p) => !p)}
              >
                {notesPreview ? 'Edit Markdown' : 'Preview'}
              </button>
            </div>

            {notesPreview ? (
              <div style={{ minHeight: '96px', padding: '0.5rem 0' }}>
                {richNotes.trim() ? (
                  <MarkdownView content={richNotes} />
                ) : (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', margin: 0 }}>
                    Nothing written yet.
                  </p>
                )}
              </div>
            ) : (
              <textarea
                id="activity-notes-input"
                className="textarea"
                rows={4}
                placeholder="Write context, links, `# headings`, `**bold**`, or `- bullet lists`..."
                value={richNotes}
                onChange={(e) => setRichNotes(e.target.value)}
              />
            )}
          </div>

          {/* Subtasks Checklist */}
          <div>
            <span className="field-label">Subtasks</span>
            {subtasks.length > 0 && (
              <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.55rem' }}>
                {subtasks.map((st, idx) => (
                  <div
                    key={st.id ?? idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.42rem 0.65rem',
                      borderRadius: '8px',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.86rem' }}>
                      <input
                        type="checkbox"
                        checked={st.completed}
                        onChange={() =>
                          setSubtasks((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, completed: !item.completed } : item
                            )
                          )
                        }
                      />
                      <span style={{ textDecoration: st.completed ? 'line-through' : 'none' }}>
                        {st.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      aria-label="Remove subtask"
                      onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="subtask-draft-input"
                className="input"
                placeholder="Add a step or checklist item..."
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
              />
              <button
                type="button"
                id="add-subtask-button"
                className="btn btn-secondary"
                onClick={handleAddSubtask}
              >
                <Plus size={16} /> Add
              </button>
            </div>
          </div>

          {/* Tags */}
          <div>
            <span className="field-label">Tags</span>
            <div className="pill-row" style={{ marginBottom: '0.55rem' }}>
              {activeTags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    className={`filter-pill ${active ? 'is-active' : ''}`}
                    onClick={() =>
                      setSelectedTagIds((prev) =>
                        prev.includes(tag.id)
                          ? prev.filter((id) => id !== tag.id)
                          : [...prev, tag.id]
                      )
                    }
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="inline-new-tag-input"
                className="input"
                placeholder="Create tag (e.g. urgent-review)"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateInlineTag();
                  }
                }}
              />
              <button
                type="button"
                id="inline-new-tag-button"
                className="btn btn-secondary"
                onClick={() => void handleCreateInlineTag()}
              >
                + Tag
              </button>
            </div>
          </div>

          {/* Customizable Reminders */}
          <div
            style={{
              padding: '0.95rem 1.05rem',
              borderRadius: '14px',
              background: 'var(--bg-subtle)',
              display: 'grid',
              gap: '0.7rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span className="field-label" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Bell size={14} style={{ color: 'var(--accent-coral)' }} />
                Remind me before deadline
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {selectedOffsets.length} active
              </span>
            </div>

            {/* Quick Preset Chips */}
            <div className="pill-row">
              {REMINDER_OFFSET_PRESETS.map((preset) => {
                const active = selectedOffsets.includes(preset.minutesBefore);
                return (
                  <button
                    key={preset.minutesBefore}
                    type="button"
                    id={`reminder-preset-${preset.minutesBefore}`}
                    className={`filter-pill ${active ? 'is-active' : ''}`}
                    style={{ fontSize: '0.75rem', padding: '0.28rem 0.66rem' }}
                    onClick={() => toggleOffsetPreset(preset.minutesBefore)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Offset Builder (Days + Hours + Minutes) */}
            <div style={{ display: 'grid', gap: '0.45rem', paddingTop: '0.45rem', borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Custom offset builder
                </span>
                <span className="badge badge-sage">
                  Preview: {formatReminderOffsetLabel(customOffsetPreviewMinutes)}
                </span>
              </div>

              <div className="reminder-builder-row">
                <div className="reminder-mini-field">
                  <label htmlFor="reminder-custom-days">Days</label>
                  <input
                    id="reminder-custom-days"
                    type="number"
                    min={0}
                    max={365}
                    className="input"
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="reminder-mini-field">
                  <label htmlFor="reminder-custom-hours">Hours</label>
                  <input
                    id="reminder-custom-hours"
                    type="number"
                    min={0}
                    max={23}
                    className="input"
                    value={customHours}
                    onChange={(e) => setCustomHours(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="reminder-mini-field">
                  <label htmlFor="reminder-custom-minutes">Minutes</label>
                  <input
                    id="reminder-custom-minutes"
                    type="number"
                    min={0}
                    max={59}
                    className="input"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <button
                  type="button"
                  id="reminder-custom-add-btn"
                  className="btn btn-secondary btn-sm"
                  style={{ height: '38px' }}
                  onClick={handleAddCustomOffset}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>

            {/* Active Reminder Chips */}
            {selectedOffsets.length > 0 && (
              <div className="reminder-chip-list">
                {selectedOffsets.map((mins) => (
                  <span key={mins} className="reminder-chip">
                    <span>{formatReminderOffsetLabel(mins)}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${formatReminderOffsetLabel(mins)} reminder`}
                      onClick={() => toggleOffsetPreset(mins)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.4rem' }}>
            <button
              type="button"
              id="cancel-activity-button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" id="save-activity-button" className="btn btn-primary">
              {editingActivity ? 'Save changes' : 'Save activity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
