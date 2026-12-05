'use client';

import React, { useState } from 'react';
import {
  CATEGORY_SWATCHES,
  type Activity,
  type ActivityDraftInput,
  type Priority,
  type RecurrenceFrequency,
  type ReminderUnit,
} from '@noteify/shared';
import { Plus, Trash2, X } from 'lucide-react';
import { useNoteify } from '@/context/NoteifyProvider';
import { MarkdownView } from './MarkdownView';

interface ActivityEditorModalProps {
  open: boolean;
  editingActivity: Activity | null;
  initialDateKey?: string | null;
  onClose: () => void;
}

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

  const activeCategories = state.categories.filter((c) => !c.deletedAt);
  const activeTags = state.tags.filter((t) => !t.deletedAt);

  const customExisting = editingActivity?.reminders.find(
    (r) => r.offsetMinutes !== 1440 && r.offsetMinutes !== 60
  );

  const [title, setTitle] = useState(() => editingActivity?.title ?? '');
  const [richNotes, setRichNotes] = useState(() => editingActivity?.richNotes ?? '');
  const [notesPreview, setNotesPreview] = useState(false);
  const [dateStr, setDateStr] = useState(() => {
    if (editingActivity) return toLocalDateInput(new Date(editingActivity.deadline));
    if (initialDateKey) return initialDateKey;
    return toLocalDateInput(new Date(Date.now() + 2 * 3_600_000));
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

  const [dayReminder, setDayReminder] = useState(() =>
    editingActivity
      ? editingActivity.reminders.some((r) => r.offsetMinutes === 1440 && r.enabled)
      : state.preferences.defaultDayReminder
  );
  const [hourReminder, setHourReminder] = useState(() =>
    editingActivity
      ? editingActivity.reminders.some((r) => r.offsetMinutes === 60 && r.enabled)
      : state.preferences.defaultHourReminder
  );
  const [customEnabled, setCustomEnabled] = useState(() =>
    Boolean(customExisting?.enabled)
  );
  const [customValue, setCustomValue] = useState(() => customExisting?.value ?? 2);
  const [customUnit, setCustomUnit] = useState<ReminderUnit>(
    () => customExisting?.unit ?? 'hours'
  );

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
    if (!title.trim() || !dateStr || !timeStr) return;

    const deadlineIso = new Date(`${dateStr}T${timeStr}`).toISOString();
    const draft: ActivityDraftInput = {
      id: editingActivity?.id,
      title: title.trim(),
      richNotes,
      priority,
      categoryId: categoryId || null,
      tagIds: selectedTagIds,
      deadline: deadlineIso,
      recurrenceRule:
        recurrenceFreq === 'none'
          ? null
          : {
              frequency: recurrenceFreq,
              interval: Math.max(1, recurrenceInterval),
            },
      subtasks,
      dayReminder,
      hourReminder,
      customReminder: customEnabled
        ? {
            enabled: true,
            value: Math.max(1, customValue),
            unit: customUnit,
          }
        : null,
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
            <h2 id="activity-modal-heading" className="serif-heading" style={{ margin: 0, fontSize: '1.6rem' }}>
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

        <form id="activity-editor-form" className="form-stack" onSubmit={handleSubmit}>
          <div>
            <label className="field-label" htmlFor="activity-title-input">
              Activity title
            </label>
            <input
              id="activity-title-input"
              className="input"
              required
              maxLength={140}
              placeholder="e.g. Submit architecture review brief"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-row-3">
            <div>
              <label className="field-label" htmlFor="activity-date-input">
                Due date
              </label>
              <input
                id="activity-date-input"
                type="date"
                className="input"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="activity-time-input">
                Time
              </label>
              <input
                id="activity-time-input"
                type="time"
                className="input"
                required
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
              />
            </div>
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
          </div>

          <div className="form-row-2">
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
                Recurring schedule
              </label>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <select
                  id="activity-recurrence-select"
                  className="select"
                  value={recurrenceFreq}
                  onChange={(e) => setRecurrenceFreq(e.target.value as RecurrenceFrequency)}
                >
                  <option value="none">Does not repeat</option>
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
                    style={{ width: '78px' }}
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

          {/* Reminders */}
          <div
            style={{
              padding: '0.95rem 1.05rem',
              borderRadius: '12px',
              background: 'var(--bg-subtle)',
              display: 'grid',
              gap: '0.6rem',
            }}
          >
            <span className="field-label" style={{ margin: 0 }}>
              Remind me before deadline
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.1rem', fontSize: '0.88rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  id="reminder-1day-checkbox"
                  type="checkbox"
                  checked={dayReminder}
                  onChange={(e) => setDayReminder(e.target.checked)}
                />
                1 day before
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  id="reminder-1hour-checkbox"
                  type="checkbox"
                  checked={hourReminder}
                  onChange={(e) => setHourReminder(e.target.checked)}
                />
                1 hour before
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  id="reminder-custom-checkbox"
                  type="checkbox"
                  checked={customEnabled}
                  onChange={(e) => setCustomEnabled(e.target.checked)}
                />
                Custom offset
              </label>
            </div>

            {customEnabled && (
              <div className="form-row-2" style={{ marginTop: '0.25rem' }}>
                <input
                  id="reminder-custom-value"
                  type="number"
                  min={1}
                  max={365}
                  className="input"
                  value={customValue}
                  onChange={(e) => setCustomValue(Number(e.target.value) || 1)}
                />
                <select
                  id="reminder-custom-unit"
                  className="select"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value as ReminderUnit)}
                >
                  <option value="minutes">minutes before</option>
                  <option value="hours">hours before</option>
                  <option value="days">days before</option>
                </select>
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
