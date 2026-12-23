'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_SWATCHES,
  composeOffsetMinutes,
  formatDeadlineDisplay,
  formatReminderOffsetLabel,
  toLocalDateKey,
  type Activity,
  type ActivityDraftInput,
  type Priority,
  type RecurrenceFrequency,
} from '@noteify/shared';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { useNoteify } from '@/context/NoteifyProvider';
import { MarkdownView } from './MarkdownView';

interface ActivityEditorModalProps {
  open: boolean;
  editingActivity: Activity | null;
  initialDateKey?: string | null;
  onClose: () => void;
}

interface ReminderDraftItem {
  minutesBefore: number;
  enabled: boolean;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function toLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseYmd(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const check = new Date(year, month, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month ||
    check.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function parseDateKeyToMonthStart(dateKey: string): Date {
  const parts = parseYmd(dateKey);
  if (parts) return new Date(parts.year, parts.month, 1);
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Strictly digits-only auto-formatter for YYYY-MM-DD (blocks all letters). */
function formatDateDigitsInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  const year = digits.slice(0, 4);
  let month = digits.slice(4, 6);
  let day = digits.slice(6, 8);

  if (month.length === 2) {
    const mNum = Number(month);
    if (mNum === 0) month = '01';
    else if (mNum > 12) month = '12';
  }
  if (day.length === 2) {
    const dNum = Number(day);
    if (dNum === 0) day = '01';
    else if (dNum > 31) day = '31';
  }

  if (digits.length <= 4) return year;
  if (digits.length <= 6) return `${year}-${month}`;
  return `${year}-${month}-${day}`;
}

/** Strictly digits-only auto-formatter for HH:MM (blocks all letters). */
function formatTimeDigitsInput(raw: string, is24h: boolean): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  let hh = digits.slice(0, 2);
  let mm = digits.slice(2, 4);

  if (hh.length === 2) {
    const hNum = Number(hh);
    if (is24h) {
      if (hNum > 23) hh = '23';
    } else {
      if (hNum === 0) hh = '12';
      else if (hNum > 12) hh = '12';
    }
  }
  if (mm.length === 2) {
    const mNum = Number(mm);
    if (mNum > 59) mm = '59';
  }

  if (digits.length <= 2) return hh;
  return `${hh}:${mm}`;
}

function formatTimeDigitsFromParts(hour24: number, minute: number, is24h: boolean): string {
  const mm = String(minute).padStart(2, '0');
  if (is24h) {
    return `${String(hour24).padStart(2, '0')}:${mm}`;
  }
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h12).padStart(2, '0')}:${mm}`;
}

function parseMaskedTime(
  input: string,
  is24h: boolean,
  meridiem: 'AM' | 'PM'
): { hour24: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(input.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute < 0 || minute > 59) return null;
  if (is24h) {
    if (hour < 0 || hour > 23) return null;
    return { hour24: hour, minute };
  }
  if (hour < 1 || hour > 12) return null;
  const hour24 = meridiem === 'PM' ? (hour === 12 ? 12 : hour + 12) : hour === 12 ? 0 : hour;
  return { hour24, minute };
}

function buildDateFromInputs(
  dateText: string,
  timeText: string,
  is24h: boolean,
  meridiem: 'AM' | 'PM'
): Date | null {
  const parts = parseYmd(dateText);
  const time = parseMaskedTime(timeText, is24h, meridiem);
  if (!parts || !time) return null;
  const d = new Date(parts.year, parts.month, parts.day, time.hour24, time.minute, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d;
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
  const [deadlineError, setDeadlineError] = useState<string | null>(null);
  const [shakeTarget, setShakeTarget] = useState<'title' | 'deadline' | null>(null);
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
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => {
    if (editingActivity) {
      return parseDateKeyToMonthStart(toLocalDateInput(new Date(editingActivity.deadline)));
    }
    if (initialDateKey) return parseDateKeyToMonthStart(initialDateKey);
    return parseDateKeyToMonthStart(toLocalDateInput(new Date(Date.now() + 2 * 3_600_000)));
  });
  const is24h = timeFormat === '24h';
  const [timeStr, setTimeStr] = useState(() => {
    const dt = editingActivity
      ? new Date(editingActivity.deadline)
      : new Date(Date.now() + 2 * 3_600_000);
    return formatTimeDigitsFromParts(dt.getHours(), dt.getMinutes(), is24h);
  });
  const [meridiem, setMeridiem] = useState<'AM' | 'PM'>(() => {
    const dt = editingActivity
      ? new Date(editingActivity.deadline)
      : new Date(Date.now() + 2 * 3_600_000);
    return dt.getHours() >= 12 ? 'PM' : 'AM';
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

  const [remindersList, setRemindersList] = useState<ReminderDraftItem[]>(() => {
    if (editingActivity) {
      const seen = new Map<number, boolean>();
      for (const r of editingActivity.reminders) {
        seen.set(r.offsetMinutes, r.enabled);
      }
      return Array.from(seen.entries())
        .map(([minutesBefore, enabled]) => ({ minutesBefore, enabled }))
        .sort((a, b) => b.minutesBefore - a.minutesBefore);
    }
    const defaults: ReminderDraftItem[] = [];
    if (state.preferences.defaultDayReminder) {
      defaults.push({ minutesBefore: 1440, enabled: true });
    }
    if (state.preferences.defaultHourReminder) {
      defaults.push({ minutesBefore: 60, enabled: true });
    }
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

  const parsedDeadlinePreview = useMemo(
    () => buildDateFromInputs(dateStr, timeStr, is24h, meridiem),
    [dateStr, timeStr, is24h, meridiem]
  );

  const deadlinePreview = useMemo(() => {
    if (!parsedDeadlinePreview) return 'Invalid date / time';
    return formatDeadlineDisplay(parsedDeadlinePreview.toISOString(), timeFormat);
  }, [parsedDeadlinePreview, timeFormat]);

  const customOffsetPreviewMinutes = composeOffsetMinutes(
    customDays,
    customHours,
    customMinutes
  );

  const triggerShake = (target: 'title' | 'deadline') => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    setShakeTarget(null);
    requestAnimationFrame(() => {
      setShakeTarget(target);
      shakeTimerRef.current = setTimeout(() => {
        setShakeTarget(null);
      }, 460);
    });
  };

  const applyDateShortcut = (daysFromToday: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    const key = toLocalDateInput(d);
    setDateStr(key);
    setDeadlineError(null);
    setPickerMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const handleDateInputChange = (value: string) => {
    const formatted = formatDateDigitsInput(value);
    setDateStr(formatted);
    setDeadlineError(null);
    const parsed = parseYmd(formatted);
    if (parsed) {
      setPickerMonth(new Date(parsed.year, parsed.month, 1));
    }
  };

  const handleTimeInputChange = (value: string) => {
    setTimeStr(formatTimeDigitsInput(value, is24h));
    setDeadlineError(null);
  };

  const handleAddCustomOffset = () => {
    const total = composeOffsetMinutes(customDays, customHours, customMinutes);
    setRemindersList((prev) => {
      if (prev.some((r) => r.minutesBefore === total)) {
        return prev.map((r) =>
          r.minutesBefore === total ? { ...r, enabled: true } : r
        );
      }
      return [...prev, { minutesBefore: total, enabled: true }].sort(
        (a, b) => b.minutesBefore - a.minutesBefore
      );
    });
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
      setDeadlineError(null);
      triggerShake('title');
      titleInputRef.current?.focus();
      return;
    }

    const parsedDeadline = buildDateFromInputs(dateStr, timeStr, is24h, meridiem);
    if (!parsedDeadline) {
      setTitleError(null);
      setDeadlineError('Please enter a valid date (YYYY-MM-DD) and time (HH:MM).');
      triggerShake('deadline');
      return;
    }

    setTitleError(null);
    setDeadlineError(null);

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
      dayReminder: remindersList.some((r) => r.minutesBefore === 1440 && r.enabled),
      hourReminder: remindersList.some((r) => r.minutesBefore === 60 && r.enabled),
      customReminder: null,
      customReminders: remindersList.map((r) => ({
        minutesBefore: r.minutesBefore,
        enabled: r.enabled,
        label: formatReminderOffsetLabel(r.minutesBefore),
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
      <div className="modal-panel">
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
              className={`input ${titleError ? 'is-invalid' : ''} ${
                shakeTarget === 'title' ? 'is-shaking' : ''
              }`}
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

          {/* Deadline Card — Compact Date (with expandable Calendar) + Typeable Time */}
          <div
            className={`picker-card ${shakeTarget === 'deadline' ? 'is-shaking' : ''}`}
            style={
              deadlineError
                ? { borderColor: 'var(--danger)' }
                : undefined
            }
          >
            <div className="picker-header">
              <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>Deadline</span>
              <span className="badge badge-coral mono-text">{deadlinePreview}</span>
            </div>
            {deadlineError && (
              <p id="activity-deadline-error" className="field-error-msg" role="alert" style={{ margin: 0 }}>
                {deadlineError}
              </p>
            )}

            <div className="deadline-inputs-row">
              <div>
                <label className="deadline-upper-label" htmlFor="activity-date-input">
                  DATE (YYYY-MM-DD)
                </label>
                <div className="date-input-wrap">
                  <input
                    id="activity-date-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    className="date-text-input mono-text"
                    placeholder="2026-12-22"
                    value={dateStr}
                    onChange={(e) => handleDateInputChange(e.target.value)}
                  />
                  <button
                    type="button"
                    id="activity-calendar-toggle"
                    className={`calendar-toggle-btn ${calendarOpen ? 'is-open' : ''}`}
                    aria-label="Toggle calendar picker"
                    aria-expanded={calendarOpen}
                    onClick={() => setCalendarOpen((open) => !open)}
                  >
                    <CalendarIcon size={17} />
                  </button>
                </div>
              </div>

              <div>
                <label className="deadline-upper-label" htmlFor="activity-time-input">
                  TIME (HH:MM)
                </label>
                <div className="date-input-wrap">
                  <input
                    id="activity-time-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    className="date-text-input mono-text"
                    placeholder={is24h ? '14:05' : '02:05'}
                    value={timeStr}
                    onChange={(e) => handleTimeInputChange(e.target.value)}
                  />
                  {!is24h && (
                    <>
                      <span className="time-meridiem-divider" aria-hidden="true" />
                      <button
                        type="button"
                        id="activity-time-meridiem-toggle"
                        className="time-meridiem-btn"
                        aria-label={`Switch to ${meridiem === 'PM' ? 'AM' : 'PM'}`}
                        onClick={() => setMeridiem((prev) => (prev === 'PM' ? 'AM' : 'PM'))}
                      >
                        {meridiem}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Expandable Calendar Drawer (stays open until calendar icon is clicked again) */}
            {calendarOpen && (
              <div className="calendar-drawer">
                <div className="picker-shortcuts">
                  {[
                    { id: 'date-shortcut-today', label: 'Today', offset: 0 },
                    { id: 'date-shortcut-tomorrow', label: 'Tomorrow', offset: 1 },
                    { id: 'date-shortcut-3days', label: '+3 Days', offset: 3 },
                    { id: 'date-shortcut-nextweek', label: 'Next Week', offset: 7 },
                  ].map((q) => {
                    const target = new Date();
                    target.setDate(target.getDate() + q.offset);
                    const active = dateStr === toLocalDateInput(target);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        id={q.id}
                        className={`filter-pill ${active ? 'is-active' : ''}`}
                        style={{ fontSize: '0.78rem', padding: '0.32rem 0.78rem' }}
                        onClick={() => applyDateShortcut(q.offset)}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="picker-header" style={{ marginBottom: '0.5rem' }}>
                    <button
                      type="button"
                      id="picker-prev-month"
                      className="btn-icon"
                      style={{ width: 32, height: 32 }}
                      aria-label="Previous month"
                      onClick={() =>
                        setPickerMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                      }
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{pickerMonthLabel}</span>
                    <button
                      type="button"
                      id="picker-next-month"
                      className="btn-icon"
                      style={{ width: 32, height: 32 }}
                      aria-label="Next month"
                      onClick={() =>
                        setPickerMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                      }
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  <div className="mini-cal-weekdays">
                    {WEEKDAYS.map((wd, idx) => (
                      <div key={idx} className="mini-cal-weekday">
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
              </div>
            )}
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

          {/* Customizable Reminders (matches redesigned card without preset chips) */}
          <div className="reminders-panel">
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                Reminders (Local Alarm + Synced Push)
              </div>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Build any custom Days / Hours / Minutes offset.
              </p>
            </div>

            {/* Nested Custom Reminder Offset Box */}
            <div className="reminder-custom-card">
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                Custom Reminder Offset
              </div>

              <div className="reminder-stepper-grid">
                {[
                  {
                    id: 'reminder-custom-days',
                    label: 'Days',
                    value: customDays,
                    max: 365,
                    set: setCustomDays,
                  },
                  {
                    id: 'reminder-custom-hours',
                    label: 'Hours',
                    value: customHours,
                    max: 23,
                    set: setCustomHours,
                  },
                  {
                    id: 'reminder-custom-minutes',
                    label: 'Mins',
                    value: customMinutes,
                    max: 59,
                    set: setCustomMinutes,
                  },
                ].map((field) => (
                  <div key={field.id} className="reminder-stepper-col">
                    <label htmlFor={field.id}>{field.label}</label>
                    <div className="reminder-stepper">
                      <button
                        type="button"
                        aria-label={`Decrease ${field.label}`}
                        onClick={() => field.set((v) => Math.max(0, v - 1))}
                      >
                        −
                      </button>
                      <input
                        id={field.id}
                        type="number"
                        min={0}
                        max={field.max}
                        value={field.value}
                        onChange={(e) =>
                          field.set(Math.max(0, Math.min(field.max, Number(e.target.value) || 0)))
                        }
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${field.label}`}
                        onClick={() => field.set((v) => Math.min(field.max, v + 1))}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="reminder-preview-row">
                <span className="reminder-preview-text">
                  Preview: {formatReminderOffsetLabel(customOffsetPreviewMinutes)}
                </span>
                <button
                  type="button"
                  id="reminder-custom-add-btn"
                  className="btn btn-primary btn-sm"
                  onClick={handleAddCustomOffset}
                >
                  + Add custom reminder
                </button>
              </div>
            </div>

            {/* Active Reminder Rows */}
            {remindersList.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                No reminders scheduled for this activity.
              </p>
            ) : (
              <div className="reminder-active-list">
                {remindersList.map((rem) => (
                  <div key={rem.minutesBefore} className="reminder-active-row">
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        color: rem.enabled ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {formatReminderOffsetLabel(rem.minutesBefore)}
                    </span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.8rem' }}>
                      <label className="ios-switch" aria-label={`Toggle ${formatReminderOffsetLabel(rem.minutesBefore)}`}>
                        <input
                          type="checkbox"
                          checked={rem.enabled}
                          onChange={(e) =>
                            setRemindersList((prev) =>
                              prev.map((item) =>
                                item.minutesBefore === rem.minutesBefore
                                  ? { ...item, enabled: e.target.checked }
                                  : item
                              )
                            )
                          }
                        />
                        <span className="ios-switch-track" />
                      </label>
                      <button
                        type="button"
                        className="reminder-remove-btn"
                        aria-label={`Remove ${formatReminderOffsetLabel(rem.minutesBefore)} reminder`}
                        onClick={() =>
                          setRemindersList((prev) =>
                            prev.filter((item) => item.minutesBefore !== rem.minutesBefore)
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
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
