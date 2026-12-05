import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  PRIORITY_META,
  type Activity,
  type Priority,
  type RecurrenceFrequency,
  type ReminderUnit,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';

interface ActivityEditorSheetProps {
  visible: boolean;
  editingActivity: Activity | null;
  initialDateKey: string | null;
  onClose: () => void;
}

function formatDateYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTimeHM(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

export function ActivityEditorSheet({
  visible,
  editingActivity,
  initialDateKey,
  onClose,
}: ActivityEditorSheetProps) {
  const { state, palette, saveActivity } = useMobileNoteify();

  const [title, setTitle] = useState('');
  const [richNotes, setRichNotes] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [timeStr, setTimeStr] = useState('17:00');
  const [priority, setPriority] = useState<Priority>('medium');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [recurrenceFreq, setRecurrenceFreq] = useState<RecurrenceFrequency>('none');

  const [subtasks, setSubtasks] = useState<
    Array<{ id?: string; title: string; completed: boolean }>
  >([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');

  const [dayReminder, setDayReminder] = useState(true);
  const [hourReminder, setHourReminder] = useState(true);
  const [customEnabled, setCustomEnabled] = useState(false);
  const [customValue, setCustomValue] = useState('2');
  const [customUnit, setCustomUnit] = useState<ReminderUnit>('hours');

  const categories = state.categories.filter((c) => !c.deletedAt);
  const tags = state.tags.filter((t) => !t.deletedAt);

  useEffect(() => {
    if (!visible) return;
    if (editingActivity) {
      const dt = new Date(editingActivity.deadline);
      setTitle(editingActivity.title);
      setRichNotes(editingActivity.richNotes);
      setDateStr(formatDateYMD(dt));
      setTimeStr(formatTimeHM(dt));
      setPriority(editingActivity.priority);
      setCategoryId(editingActivity.categoryId);
      setTagIds(editingActivity.tagIds);
      setRecurrenceFreq(editingActivity.recurrenceRule?.frequency ?? 'none');
      setSubtasks(
        editingActivity.subtasks.map((st) => ({
          id: st.id,
          title: st.title,
          completed: st.completed,
        }))
      );
      setDayReminder(
        editingActivity.reminders.some((r) => r.offsetMinutes === 1440 && r.enabled)
      );
      setHourReminder(
        editingActivity.reminders.some((r) => r.offsetMinutes === 60 && r.enabled)
      );
      const custom = editingActivity.reminders.find(
        (r) => r.offsetMinutes !== 1440 && r.offsetMinutes !== 60
      );
      setCustomEnabled(Boolean(custom?.enabled));
      setCustomValue(String(custom?.value ?? 2));
      setCustomUnit(custom?.unit ?? 'hours');
    } else {
      const def = new Date(Date.now() + 2 * 3_600_000);
      setTitle('');
      setRichNotes('');
      setDateStr(initialDateKey ?? formatDateYMD(def));
      setTimeStr(formatTimeHM(def));
      setPriority('medium');
      setCategoryId(categories[0]?.id ?? null);
      setTagIds([]);
      setRecurrenceFreq('none');
      setSubtasks([]);
      setSubtaskDraft('');
      setDayReminder(state.preferences.defaultDayReminder);
      setHourReminder(state.preferences.defaultHourReminder);
      setCustomEnabled(false);
      setCustomValue('2');
      setCustomUnit('hours');
    }
  }, [visible, editingActivity, initialDateKey]);

  const handleAddSubtask = () => {
    if (!subtaskDraft.trim()) return;
    setSubtasks((prev) => [...prev, { title: subtaskDraft.trim(), completed: false }]);
    setSubtaskDraft('');
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    const parsedDeadline = new Date(`${dateStr}T${timeStr}`);
    const deadlineIso = Number.isNaN(parsedDeadline.getTime())
      ? new Date(Date.now() + 3_600_000).toISOString()
      : parsedDeadline.toISOString();

    await saveActivity({
      id: editingActivity?.id,
      title: title.trim(),
      richNotes,
      priority,
      categoryId,
      tagIds,
      deadline: deadlineIso,
      recurrenceRule:
        recurrenceFreq === 'none'
          ? null
          : { frequency: recurrenceFreq, interval: 1 },
      subtasks,
      dayReminder,
      hourReminder,
      customReminder: customEnabled
        ? {
            enabled: true,
            value: Math.max(1, Number(customValue) || 1),
            unit: customUnit,
          }
        : null,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: palette.bgCanvas }]}>
        <View style={[styles.topBar, { borderBottomColor: palette.borderSubtle }]}>
          <Pressable onPress={onClose}>
            <Text style={{ fontSize: 15, color: palette.textSecondary }}>Cancel</Text>
          </Pressable>
          <Text style={{ fontSize: 16, fontWeight: '700', color: palette.textPrimary }}>
            {editingActivity ? 'Edit Activity' : 'New Activity'}
          </Text>
          <Pressable onPress={() => void handleSave()}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: palette.accentCoral }}>
              Save
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.form}>
          <Text style={[styles.label, { color: palette.textPrimary }]}>Activity Title</Text>
          <TextInput
            placeholder="e.g. Submit architecture review"
            placeholderTextColor={palette.textMuted}
            value={title}
            onChangeText={setTitle}
            style={[
              styles.input,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                color: palette.textPrimary,
              },
            ]}
          />

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: palette.textPrimary }]}>
                Date (YYYY-MM-DD)
              </Text>
              <TextInput
                value={dateStr}
                onChangeText={setDateStr}
                placeholder="2026-12-06"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                    color: palette.textPrimary,
                  },
                ]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: palette.textPrimary }]}>
                Time (HH:MM)
              </Text>
              <TextInput
                value={timeStr}
                onChangeText={setTimeStr}
                placeholder="17:00"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                    color: palette.textPrimary,
                  },
                ]}
              />
            </View>
          </View>

          <Text style={[styles.label, { color: palette.textPrimary }]}>Priority</Text>
          <View style={styles.chipRow}>
            {(['low', 'medium', 'high', 'urgent'] as Priority[]).map((p) => {
              const active = priority === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => setPriority(p)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.accentCoral : palette.bgSurface,
                      borderColor: active ? palette.accentCoral : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: active ? '#FFFFFF' : palette.textSecondary,
                    }}
                  >
                    {PRIORITY_META[p].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: palette.textPrimary }]}>Category</Text>
          <View style={styles.chipRow}>
            {categories.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryId(active ? null : cat.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.textPrimary : palette.bgSurface,
                      borderColor: active ? palette.textPrimary : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: active ? palette.bgCanvas : palette.textSecondary,
                    }}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: palette.textPrimary }]}>Repeat</Text>
          <View style={styles.chipRow}>
            {(['none', 'daily', 'weekly', 'monthly', 'yearly'] as RecurrenceFrequency[]).map(
              (freq) => {
                const active = recurrenceFreq === freq;
                return (
                  <Pressable
                    key={freq}
                    onPress={() => setRecurrenceFreq(freq)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.accentSage : palette.bgSurface,
                        borderColor: active ? palette.accentSage : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: active ? '#FFFFFF' : palette.textSecondary,
                      }}
                    >
                      {freq}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </View>

          <Text style={[styles.label, { color: palette.textPrimary }]}>
            Rich Notes (Markdown)
          </Text>
          <TextInput
            multiline
            placeholder="Write context, # headings, **bold**, or - bullet points..."
            placeholderTextColor={palette.textMuted}
            value={richNotes}
            onChangeText={setRichNotes}
            style={[
              styles.input,
              {
                minHeight: 96,
                textAlignVertical: 'top',
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                color: palette.textPrimary,
              },
            ]}
          />

          {/* Subtasks */}
          <Text style={[styles.label, { color: palette.textPrimary }]}>Subtasks</Text>
          {subtasks.map((st, idx) => (
            <View key={idx} style={styles.subtaskEditRow}>
              <Pressable
                onPress={() =>
                  setSubtasks((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, completed: !item.completed } : item
                    )
                  )
                }
              >
                <Text style={{ fontSize: 15, color: palette.accentSage }}>
                  {st.completed ? '☑' : '☐'}
                </Text>
              </Pressable>
              <Text style={{ flex: 1, color: palette.textPrimary }}>{st.title}</Text>
              <Pressable
                onPress={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
              >
                <Text style={{ color: palette.danger, fontSize: 12 }}>Remove</Text>
              </Pressable>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              placeholder="Add checklist step..."
              placeholderTextColor={palette.textMuted}
              value={subtaskDraft}
              onChangeText={setSubtaskDraft}
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                  color: palette.textPrimary,
                },
              ]}
            />
            <Pressable
              onPress={handleAddSubtask}
              style={[styles.addStepBtn, { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle }]}
            >
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>+ Add</Text>
            </Pressable>
          </View>

          {/* Tags */}
          <Text style={[styles.label, { color: palette.textPrimary }]}>Tags</Text>
          <View style={styles.chipRow}>
            {tags.map((tag) => {
              const active = tagIds.includes(tag.id);
              return (
                <Pressable
                  key={tag.id}
                  onPress={() =>
                    setTagIds((prev) =>
                      prev.includes(tag.id)
                        ? prev.filter((id) => id !== tag.id)
                        : [...prev, tag.id]
                    )
                  }
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.accentCoralSoft : palette.bgSurface,
                      borderColor: active ? palette.accentCoral : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: active ? palette.accentCoral : palette.textMuted,
                    }}
                  >
                    #{tag.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Reminders */}
          <View
            style={[
              styles.reminderBox,
              { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
            ]}
          >
            <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
              Reminders (Local Alarm + Synced Push)
            </Text>
            <View style={styles.switchRow}>
              <Text style={{ color: palette.textSecondary }}>1 day before</Text>
              <Switch value={dayReminder} onValueChange={setDayReminder} />
            </View>
            <View style={styles.switchRow}>
              <Text style={{ color: palette.textSecondary }}>1 hour before</Text>
              <Switch value={hourReminder} onValueChange={setHourReminder} />
            </View>
            <View style={styles.switchRow}>
              <Text style={{ color: palette.textSecondary }}>Custom offset</Text>
              <Switch value={customEnabled} onValueChange={setCustomEnabled} />
            </View>
            {customEnabled && (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  keyboardType="number-pad"
                  value={customValue}
                  onChangeText={setCustomValue}
                  style={[
                    styles.input,
                    {
                      width: 72,
                      backgroundColor: palette.bgElevated,
                      borderColor: palette.borderSubtle,
                      color: palette.textPrimary,
                    },
                  ]}
                />
                {(['minutes', 'hours', 'days'] as ReminderUnit[]).map((u) => (
                  <Pressable
                    key={u}
                    onPress={() => setCustomUnit(u)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          customUnit === u ? palette.accentCoral : palette.bgElevated,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: customUnit === u ? '#FFFFFF' : palette.textSecondary,
                      }}
                    >
                      {u}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 46 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  form: { padding: 18, paddingBottom: 60, gap: 11 },
  label: { fontSize: 12.5, fontWeight: '700', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  subtaskEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  addStepBtn: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  reminderBox: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 15,
    padding: 14,
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
