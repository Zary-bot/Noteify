import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  REMINDER_OFFSET_PRESETS,
  composeOffsetMinutes,
  formatDeadlineDisplay,
  formatReminderOffsetLabel,
  toLocalDateKey,
  type Activity,
  type Priority,
  type RecurrenceFrequency,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { SpringPressable, useShakeAnimation } from '../components/IosMotion';
import { useKeyboardInset } from '../hooks/useKeyboardInset';

interface ActivityEditorSheetProps {
  visible: boolean;
  editingActivity: Activity | null;
  initialDateKey: string | null;
  onClose: () => void;
}

interface ReminderDraftItem {
  minutesBefore: number;
  enabled: boolean;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const QUICK_TIMES = [
  { hour24: 9, minute: 0, label12: '9:00 AM', label24: '09:00' },
  { hour24: 12, minute: 0, label12: '12:00 PM', label24: '12:00' },
  { hour24: 17, minute: 0, label12: '5:00 PM', label24: '17:00' },
  { hour24: 21, minute: 0, label12: '9:00 PM', label24: '21:00' },
] as const;

const QUICK_MINUTES = [0, 15, 30, 45] as const;

function parseYmd(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

function buildDateFromParts(dateKey: string, hour24: number, minute: number): Date | null {
  const parts = parseYmd(dateKey);
  if (!parts) return null;
  const d = new Date(parts.year, parts.month, parts.day, hour24, minute, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function ActivityEditorSheet({
  visible,
  editingActivity,
  initialDateKey,
  onClose,
}: ActivityEditorSheetProps) {
  const { state, palette, fontFamily, scaled, saveActivity } = useMobileNoteify();
  const keyboardHeight = useKeyboardInset();
  const { shakeStyle, triggerShake } = useShakeAnimation();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const timeFormat = state.preferences.timeFormat ?? '12h';
  const is24h = timeFormat === '24h';

  const [title, setTitle] = useState('');
  const [richNotes, setRichNotes] = useState('');
  const [selectedDateKey, setSelectedDateKey] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [hour24, setHour24] = useState(17);
  const [minute, setMinute] = useState(0);
  const [priority, setPriority] = useState<Priority>('medium');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [recurrenceFreq, setRecurrenceFreq] = useState<RecurrenceFrequency>('none');

  const [subtasks, setSubtasks] = useState<
    Array<{ id?: string; title: string; completed: boolean }>
  >([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');

  // Reminders state
  const [remindersList, setRemindersList] = useState<ReminderDraftItem[]>([]);
  const [customDays, setCustomDays] = useState('0');
  const [customHours, setCustomHours] = useState('2');
  const [customMins, setCustomMins] = useState('0');

  // Validation state
  const [titleError, setTitleError] = useState(false);
  const [deadlineError, setDeadlineError] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const categories = state.categories.filter((c) => !c.deletedAt);
  const tags = state.tags.filter((t) => !t.deletedAt);
  const todayKey = toLocalDateKey(new Date().toISOString());

  useEffect(() => {
    if (!visible) return;
    setTitleError(false);
    setDeadlineError(false);
    setValidationMessage(null);

    if (editingActivity) {
      const dt = new Date(editingActivity.deadline);
      const ymd = toLocalDateKey(dt.toISOString());
      setTitle(editingActivity.title);
      setRichNotes(editingActivity.richNotes);
      setSelectedDateKey(ymd);
      setCalendarMonth(new Date(dt.getFullYear(), dt.getMonth(), 1));
      setHour24(dt.getHours());
      setMinute(dt.getMinutes());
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
      setSubtaskDraft('');
      setRemindersList(
        editingActivity.reminders.map((r) => ({
          minutesBefore: r.offsetMinutes,
          enabled: r.enabled,
        }))
      );
    } else {
      const def = new Date(Date.now() + 2 * 3_600_000);
      const dateKey = initialDateKey ?? toLocalDateKey(def.toISOString());
      const parsed = parseYmd(dateKey);
      setTitle('');
      setRichNotes('');
      setSelectedDateKey(dateKey);
      setCalendarMonth(
        parsed
          ? new Date(parsed.year, parsed.month, 1)
          : new Date(def.getFullYear(), def.getMonth(), 1)
      );
      setHour24(def.getHours());
      setMinute(Math.floor(def.getMinutes() / 5) * 5);
      setPriority('medium');
      setCategoryId(categories[0]?.id ?? null);
      setTagIds([]);
      setRecurrenceFreq('none');
      setSubtasks([]);
      setSubtaskDraft('');
      const initialReminders: ReminderDraftItem[] = [];
      if (state.preferences.defaultDayReminder) {
        initialReminders.push({ minutesBefore: 1440, enabled: true });
      }
      if (state.preferences.defaultHourReminder) {
        initialReminders.push({ minutesBefore: 60, enabled: true });
      }
      setRemindersList(initialReminders);
    }
    setCustomDays('0');
    setCustomHours('2');
    setCustomMins('0');
  }, [visible, editingActivity, initialDateKey]);

  const calendarCells = useMemo(() => {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth();
    const first = new Date(y, m, 1);
    const start = new Date(y, m, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx);
      return {
        date: d,
        key: toLocalDateKey(d.toISOString()),
        inMonth: d.getMonth() === m,
      };
    });
  }, [calendarMonth]);

  const monthTitle = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
      }).format(calendarMonth),
    [calendarMonth]
  );

  const previewDate = useMemo(
    () => buildDateFromParts(selectedDateKey, hour24, minute),
    [selectedDateKey, hour24, minute]
  );

  const customOffsetTotal = composeOffsetMinutes(
    Number(customDays) || 0,
    Number(customHours) || 0,
    Number(customMins) || 0
  );

  const selectQuickDateOffset = (daysFromToday: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    setSelectedDateKey(toLocalDateKey(d.toISOString()));
    setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setDeadlineError(false);
  };

  // 12h display helpers
  const isPm = hour24 >= 12;
  const displayHour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const stepHour = (delta: number) => {
    setHour24((prev) => (prev + delta + 24) % 24);
    setDeadlineError(false);
  };

  const stepMinute = (delta: number) => {
    setMinute((prev) => (prev + delta + 60) % 60);
    setDeadlineError(false);
  };

  const setMeridiem = (pm: boolean) => {
    setHour24((prev) => {
      const h12 = prev % 12;
      return pm ? h12 + 12 : h12;
    });
  };

  const togglePresetReminder = (minutesBefore: number) => {
    setRemindersList((prev) => {
      const exists = prev.find((r) => r.minutesBefore === minutesBefore);
      if (exists) {
        return prev.filter((r) => r.minutesBefore !== minutesBefore);
      }
      return [...prev, { minutesBefore, enabled: true }].sort(
        (a, b) => b.minutesBefore - a.minutesBefore
      );
    });
  };

  const handleAddCustomReminder = () => {
    const offset = customOffsetTotal;
    setRemindersList((prev) => {
      if (prev.some((r) => r.minutesBefore === offset)) {
        return prev.map((r) =>
          r.minutesBefore === offset ? { ...r, enabled: true } : r
        );
      }
      return [...prev, { minutesBefore: offset, enabled: true }].sort(
        (a, b) => b.minutesBefore - a.minutesBefore
      );
    });
  };

  const adjustNumericField = (
    current: string,
    delta: number,
    max: number,
    setter: (v: string) => void
  ) => {
    const next = Math.max(0, Math.min(max, (Number(current) || 0) + delta));
    setter(String(next));
  };

  const handleAddSubtask = () => {
    if (!subtaskDraft.trim()) return;
    setSubtasks((prev) => [...prev, { title: subtaskDraft.trim(), completed: false }]);
    setSubtaskDraft('');
  };

  const handleSave = async () => {
    const missingTitle = !title.trim();
    const invalidDeadline = !previewDate;

    if (missingTitle || invalidDeadline) {
      setTitleError(missingTitle);
      setDeadlineError(invalidDeadline);
      setValidationMessage(
        missingTitle && invalidDeadline
          ? 'Please enter an activity title and choose a valid deadline.'
          : missingTitle
          ? 'Activity title is required before saving.'
          : 'Please pick a valid deadline date and time.'
      );
      triggerShake();
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    const deadlineIso = previewDate.toISOString();
    const dayRem = remindersList.some((r) => r.minutesBefore === 1440 && r.enabled);
    const hourRem = remindersList.some((r) => r.minutesBefore === 60 && r.enabled);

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
      dayReminder: dayRem,
      hourReminder: hourRem,
      customReminders: remindersList.map((r) => ({
        minutesBefore: r.minutesBefore,
        enabled: r.enabled,
        label: formatReminderOffsetLabel(r.minutesBefore),
      })),
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: palette.bgCanvas }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Animated.View style={[{ flex: 1 }, shakeStyle]}>
          <View style={[styles.topBar, { borderBottomColor: palette.borderSubtle }]}>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text
                style={{
                  fontSize: scaled(15),
                  fontFamily,
                  color: palette.textSecondary,
                }}
              >
                Cancel
              </Text>
            </Pressable>
            <Text
              style={{
                fontSize: scaled(16),
                fontFamily,
                fontWeight: '700',
                color: palette.textPrimary,
              }}
            >
              {editingActivity ? 'Edit Activity' : 'New Activity'}
            </Text>
            <Pressable onPress={() => void handleSave()} hitSlop={8}>
              <Text
                style={{
                  fontSize: scaled(15),
                  fontFamily,
                  fontWeight: '700',
                  color: palette.accentCoral,
                }}
              >
                Save
              </Text>
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.form,
              { paddingBottom: 90 + keyboardHeight },
            ]}
          >
            {validationMessage && (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: palette.dangerSoft,
                    borderColor: palette.danger,
                  },
                ]}
              >
                <Text
                  style={{
                    color: palette.danger,
                    fontSize: scaled(13),
                    fontFamily,
                    fontWeight: '700',
                  }}
                >
                  {validationMessage}
                </Text>
              </View>
            )}

            {/* Activity Title */}
            <Text
              style={[
                styles.label,
                {
                  color: titleError ? palette.danger : palette.textPrimary,
                  fontSize: scaled(12.5),
                  fontFamily,
                },
              ]}
            >
              Activity Title *
            </Text>
            <TextInput
              placeholder="e.g. Submit architecture review"
              placeholderTextColor={palette.textMuted}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (titleError && text.trim()) {
                  setTitleError(false);
                  if (!deadlineError) setValidationMessage(null);
                }
              }}
              style={[
                styles.input,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: titleError ? palette.danger : palette.borderSubtle,
                  borderWidth: titleError ? 1.8 : 1,
                  color: palette.textPrimary,
                  fontSize: scaled(14.5),
                  fontFamily,
                },
              ]}
            />

            {/* Visual Date & Time Picker */}
            <View
              style={[
                styles.pickerCard,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: deadlineError ? palette.danger : palette.borderSubtle,
                },
              ]}
            >
              <View style={styles.pickerSummaryRow}>
                <Text
                  style={[
                    styles.sectionHeading,
                    { color: palette.textPrimary, fontSize: scaled(14), fontFamily },
                  ]}
                >
                  Deadline
                </Text>
                <View
                  style={[
                    styles.deadlineBadge,
                    { backgroundColor: palette.accentCoralSoft },
                  ]}
                >
                  <Text
                    style={{
                      color: palette.accentCoral,
                      fontSize: scaled(12.5),
                      fontFamily,
                      fontWeight: '700',
                    }}
                  >
                    {previewDate
                      ? formatDeadlineDisplay(previewDate.toISOString(), timeFormat)
                      : 'Select date & time'}
                  </Text>
                </View>
              </View>

              {/* Quick Date Shortcuts */}
              <View style={styles.chipRow}>
                {[
                  { label: 'Today', offset: 0 },
                  { label: 'Tomorrow', offset: 1 },
                  { label: '+3 Days', offset: 3 },
                  { label: 'Next Week', offset: 7 },
                ].map((q) => {
                  const target = new Date();
                  target.setDate(target.getDate() + q.offset);
                  const active = selectedDateKey === toLocalDateKey(target.toISOString());
                  return (
                    <SpringPressable
                      key={q.label}
                      haptic="selection"
                      scaleTo={0.94}
                      onPress={() => selectQuickDateOffset(q.offset)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? palette.accentCoral
                            : palette.bgElevated,
                          borderColor: active
                            ? palette.accentCoral
                            : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(11.5),
                          fontFamily,
                          fontWeight: '700',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {q.label}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </View>

              {/* Interactive Month Calendar Grid */}
              <View style={styles.monthHeader}>
                <SpringPressable
                  haptic="selection"
                  scaleTo={0.88}
                  onPress={() =>
                    setCalendarMonth(
                      (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                    )
                  }
                  style={[styles.monthNavBtn, { backgroundColor: palette.bgElevated }]}
                >
                  <Text style={{ fontSize: scaled(17), color: palette.textPrimary }}>‹</Text>
                </SpringPressable>
                <Text
                  style={{
                    fontSize: scaled(14),
                    fontFamily,
                    fontWeight: '700',
                    color: palette.textPrimary,
                  }}
                >
                  {monthTitle}
                </Text>
                <SpringPressable
                  haptic="selection"
                  scaleTo={0.88}
                  onPress={() =>
                    setCalendarMonth(
                      (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                    )
                  }
                  style={[styles.monthNavBtn, { backgroundColor: palette.bgElevated }]}
                >
                  <Text style={{ fontSize: scaled(17), color: palette.textPrimary }}>›</Text>
                </SpringPressable>
              </View>

              <View style={styles.weekRow}>
                {WEEKDAYS.map((w, idx) => (
                  <Text
                    key={idx}
                    style={[
                      styles.weekdayLabel,
                      { color: palette.textMuted, fontSize: scaled(11), fontFamily },
                    ]}
                  >
                    {w}
                  </Text>
                ))}
              </View>

              <View style={styles.calendarGrid}>
                {calendarCells.map((cell) => {
                  const selected = cell.key === selectedDateKey;
                  const isToday = cell.key === todayKey;
                  return (
                    <View key={cell.key} style={{ width: '14.28%', padding: 1.5 }}>
                      <Pressable
                        onPress={() => {
                          setSelectedDateKey(cell.key);
                          if (!cell.inMonth) {
                            setCalendarMonth(
                              new Date(cell.date.getFullYear(), cell.date.getMonth(), 1)
                            );
                          }
                          setDeadlineError(false);
                        }}
                        style={[
                          styles.calendarDayCell,
                          {
                            backgroundColor: selected
                              ? palette.accentCoral
                              : isToday
                              ? palette.accentCoralSoft
                              : palette.bgElevated,
                            borderColor:
                              isToday && !selected ? palette.accentCoral : 'transparent',
                            opacity: cell.inMonth ? 1 : 0.35,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: scaled(12),
                            fontFamily,
                            fontWeight: selected || isToday ? '700' : '500',
                            color: selected ? '#FFFFFF' : palette.textPrimary,
                          }}
                        >
                          {cell.date.getDate()}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              {/* Interactive Time Picker (12h / 24h aware) */}
              <View
                style={[styles.timeDivider, { backgroundColor: palette.borderSubtle }]}
              />

              <Text
                style={[
                  styles.subLabel,
                  { color: palette.textSecondary, fontSize: scaled(12), fontFamily },
                ]}
              >
                Time ({is24h ? '24-Hour' : '12-Hour'})
              </Text>

              <View style={styles.timeStepperRow}>
                {/* Hour Stepper */}
                <View
                  style={[
                    styles.stepperBox,
                    {
                      backgroundColor: palette.bgElevated,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.9}
                    onPress={() => stepHour(-1)}
                    style={styles.stepBtn}
                  >
                    <Text
                      style={{
                        fontSize: scaled(18),
                        fontWeight: '700',
                        color: palette.textPrimary,
                      }}
                    >
                      −
                    </Text>
                  </SpringPressable>
                  <View style={{ alignItems: 'center', minWidth: 38 }}>
                    <Text
                      style={{
                        fontSize: scaled(18),
                        fontFamily,
                        fontWeight: '700',
                        color: palette.textPrimary,
                      }}
                    >
                      {is24h
                        ? String(hour24).padStart(2, '0')
                        : String(displayHour12).padStart(2, '0')}
                    </Text>
                    <Text
                      style={{
                        fontSize: scaled(10),
                        fontFamily,
                        color: palette.textMuted,
                      }}
                    >
                      HR
                    </Text>
                  </View>
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.9}
                    onPress={() => stepHour(1)}
                    style={styles.stepBtn}
                  >
                    <Text
                      style={{
                        fontSize: scaled(18),
                        fontWeight: '700',
                        color: palette.textPrimary,
                      }}
                    >
                      +
                    </Text>
                  </SpringPressable>
                </View>

                <Text
                  style={{
                    fontSize: scaled(20),
                    fontWeight: '800',
                    color: palette.textMuted,
                  }}
                >
                  :
                </Text>

                {/* Minute Stepper */}
                <View
                  style={[
                    styles.stepperBox,
                    {
                      backgroundColor: palette.bgElevated,
                      borderColor: palette.borderSubtle,
                    },
                  ]}
                >
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.9}
                    onPress={() => stepMinute(-5)}
                    style={styles.stepBtn}
                  >
                    <Text
                      style={{
                        fontSize: scaled(18),
                        fontWeight: '700',
                        color: palette.textPrimary,
                      }}
                    >
                      −
                    </Text>
                  </SpringPressable>
                  <View style={{ alignItems: 'center', minWidth: 38 }}>
                    <Text
                      style={{
                        fontSize: scaled(18),
                        fontFamily,
                        fontWeight: '700',
                        color: palette.textPrimary,
                      }}
                    >
                      {String(minute).padStart(2, '0')}
                    </Text>
                    <Text
                      style={{
                        fontSize: scaled(10),
                        fontFamily,
                        color: palette.textMuted,
                      }}
                    >
                      MIN
                    </Text>
                  </View>
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.9}
                    onPress={() => stepMinute(5)}
                    style={styles.stepBtn}
                  >
                    <Text
                      style={{
                        fontSize: scaled(18),
                        fontWeight: '700',
                        color: palette.textPrimary,
                      }}
                    >
                      +
                    </Text>
                  </SpringPressable>
                </View>

                {/* AM/PM Toggle when in 12h mode */}
                {!is24h && (
                  <View
                    style={[
                      styles.meridiemBox,
                      {
                        backgroundColor: palette.bgElevated,
                        borderColor: palette.borderSubtle,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => setMeridiem(false)}
                      style={[
                        styles.meridiemBtn,
                        !isPm && { backgroundColor: palette.accentCoral },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(12),
                          fontFamily,
                          fontWeight: '700',
                          color: !isPm ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        AM
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setMeridiem(true)}
                      style={[
                        styles.meridiemBtn,
                        isPm && { backgroundColor: palette.accentCoral },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(12),
                          fontFamily,
                          fontWeight: '700',
                          color: isPm ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        PM
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Quick Minute & Time Presets */}
              <View style={styles.chipRow}>
                {QUICK_MINUTES.map((m) => {
                  const active = minute === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMinute(m)}
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor: active
                            ? palette.textPrimary
                            : palette.bgElevated,
                          borderColor: active
                            ? palette.textPrimary
                            : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(11),
                          fontFamily,
                          fontWeight: '700',
                          color: active ? palette.bgCanvas : palette.textSecondary,
                        }}
                      >
                        :{String(m).padStart(2, '0')}
                      </Text>
                    </Pressable>
                  );
                })}
                {QUICK_TIMES.map((qt) => {
                  const active = hour24 === qt.hour24 && minute === qt.minute;
                  return (
                    <Pressable
                      key={qt.label24}
                      onPress={() => {
                        setHour24(qt.hour24);
                        setMinute(qt.minute);
                      }}
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor: active
                            ? palette.accentSage
                            : palette.bgElevated,
                          borderColor: active
                            ? palette.accentSage
                            : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(11),
                          fontFamily,
                          fontWeight: '700',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {is24h ? qt.label24 : qt.label12}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Priority */}
            <Text
              style={[
                styles.label,
                { color: palette.textPrimary, fontSize: scaled(12.5), fontFamily },
              ]}
            >
              Priority
            </Text>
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
                        fontSize: scaled(12.5),
                        fontFamily,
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

            {/* Category */}
            <Text
              style={[
                styles.label,
                { color: palette.textPrimary, fontSize: scaled(12.5), fontFamily },
              ]}
            >
              Category
            </Text>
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
                        fontSize: scaled(12.5),
                        fontFamily,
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

            {/* Repeat */}
            <Text
              style={[
                styles.label,
                { color: palette.textPrimary, fontSize: scaled(12.5), fontFamily },
              ]}
            >
              Repeat
            </Text>
            <View style={styles.chipRow}>
              {(
                ['none', 'daily', 'weekly', 'monthly', 'yearly'] as RecurrenceFrequency[]
              ).map((freq) => {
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
                        fontSize: scaled(12.5),
                        fontFamily,
                        fontWeight: '600',
                        color: active ? '#FFFFFF' : palette.textSecondary,
                      }}
                    >
                      {freq}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Rich Notes */}
            <Text
              style={[
                styles.label,
                { color: palette.textPrimary, fontSize: scaled(12.5), fontFamily },
              ]}
            >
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
                  minHeight: 92,
                  textAlignVertical: 'top',
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                  color: palette.textPrimary,
                  fontSize: scaled(14),
                  fontFamily,
                },
              ]}
            />

            {/* Subtasks */}
            <Text
              style={[
                styles.label,
                { color: palette.textPrimary, fontSize: scaled(12.5), fontFamily },
              ]}
            >
              Subtasks
            </Text>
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
                  <Text style={{ fontSize: scaled(15), color: palette.accentSage }}>
                    {st.completed ? '☑' : '☐'}
                  </Text>
                </Pressable>
                <Text
                  style={{
                    flex: 1,
                    color: palette.textPrimary,
                    fontSize: scaled(14),
                    fontFamily,
                  }}
                >
                  {st.title}
                </Text>
                <Pressable
                  onPress={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Text
                    style={{
                      color: palette.danger,
                      fontSize: scaled(12),
                      fontFamily,
                      fontWeight: '600',
                    }}
                  >
                    Remove
                  </Text>
                </Pressable>
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                placeholder="Add checklist step..."
                placeholderTextColor={palette.textMuted}
                value={subtaskDraft}
                onChangeText={setSubtaskDraft}
                onSubmitEditing={handleAddSubtask}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                    color: palette.textPrimary,
                    fontSize: scaled(14),
                    fontFamily,
                  },
                ]}
              />
              <Pressable
                onPress={handleAddSubtask}
                style={[
                  styles.addStepBtn,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontWeight: '700',
                    color: palette.textPrimary,
                    fontSize: scaled(13.5),
                    fontFamily,
                  }}
                >
                  + Add
                </Text>
              </Pressable>
            </View>

            {/* Tags */}
            <Text
              style={[
                styles.label,
                { color: palette.textPrimary, fontSize: scaled(12.5), fontFamily },
              ]}
            >
              Tags
            </Text>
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
                        backgroundColor: active
                          ? palette.accentCoralSoft
                          : palette.bgSurface,
                        borderColor: active ? palette.accentCoral : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: scaled(12),
                        fontFamily,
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

            {/* Customizable Reminders */}
            <View
              style={[
                styles.reminderBox,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <Text
                style={{
                  fontWeight: '700',
                  fontSize: scaled(14.5),
                  fontFamily,
                  color: palette.textPrimary,
                }}
              >
                Reminders (Local Alarm + Synced Push)
              </Text>
              <Text
                style={{
                  fontSize: scaled(12),
                  fontFamily,
                  color: palette.textMuted,
                }}
              >
                Tap quick presets or build any custom Days / Hours / Minutes offset.
              </Text>

              {/* Quick Reminder Preset Chips */}
              <View style={styles.chipRow}>
                {REMINDER_OFFSET_PRESETS.map((preset) => {
                  const active = remindersList.some(
                    (r) => r.minutesBefore === preset.minutesBefore && r.enabled
                  );
                  return (
                    <SpringPressable
                      key={preset.minutesBefore}
                      haptic="selection"
                      scaleTo={0.94}
                      onPress={() => togglePresetReminder(preset.minutesBefore)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? palette.accentSage
                            : palette.bgElevated,
                          borderColor: active
                            ? palette.accentSage
                            : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(11.5),
                          fontFamily,
                          fontWeight: '700',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {preset.label}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </View>

              {/* Custom Reminder Offset Builder */}
              <View
                style={[
                  styles.customBuilderBox,
                  {
                    backgroundColor: palette.bgElevated,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(12.5),
                    fontFamily,
                    fontWeight: '700',
                    color: palette.textPrimary,
                  }}
                >
                  Custom Reminder Offset
                </Text>

                <View style={styles.offsetGrid}>
                  {[
                    {
                      label: 'Days',
                      val: customDays,
                      max: 365,
                      setter: setCustomDays,
                    },
                    {
                      label: 'Hours',
                      val: customHours,
                      max: 23,
                      setter: setCustomHours,
                    },
                    {
                      label: 'Mins',
                      val: customMins,
                      max: 59,
                      setter: setCustomMins,
                    },
                  ].map((field) => (
                    <View key={field.label} style={styles.offsetCol}>
                      <Text
                        style={{
                          fontSize: scaled(11),
                          fontFamily,
                          fontWeight: '600',
                          color: palette.textMuted,
                          marginBottom: 4,
                        }}
                      >
                        {field.label}
                      </Text>
                      <View
                        style={[
                          styles.offsetStepper,
                          {
                            backgroundColor: palette.bgSurface,
                            borderColor: palette.borderSubtle,
                          },
                        ]}
                      >
                        <Pressable
                          onPress={() =>
                            adjustNumericField(field.val, -1, field.max, field.setter)
                          }
                          style={styles.offsetMiniBtn}
                        >
                          <Text
                            style={{
                              fontSize: scaled(15),
                              fontWeight: '700',
                              color: palette.textPrimary,
                            }}
                          >
                            −
                          </Text>
                        </Pressable>
                        <TextInput
                          keyboardType="number-pad"
                          value={field.val}
                          onChangeText={(txt) =>
                            field.setter(txt.replace(/[^0-9]/g, '').slice(0, 3))
                          }
                          style={{
                            flex: 1,
                            textAlign: 'center',
                            color: palette.textPrimary,
                            fontSize: scaled(14),
                            fontFamily,
                            fontWeight: '700',
                            paddingVertical: 4,
                          }}
                        />
                        <Pressable
                          onPress={() =>
                            adjustNumericField(field.val, 1, field.max, field.setter)
                          }
                          style={styles.offsetMiniBtn}
                        >
                          <Text
                            style={{
                              fontSize: scaled(15),
                              fontWeight: '700',
                              color: palette.textPrimary,
                            }}
                          >
                            +
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={styles.customPreviewRow}>
                  <Text
                    style={{
                      flex: 1,
                      fontSize: scaled(12.5),
                      fontFamily,
                      fontWeight: '600',
                      color: palette.accentCoral,
                    }}
                  >
                    Preview: {formatReminderOffsetLabel(customOffsetTotal)}
                  </Text>
                  <SpringPressable
                    haptic="light"
                    onPress={handleAddCustomReminder}
                    style={[
                      styles.addReminderBtn,
                      { backgroundColor: palette.accentCoral },
                    ]}
                  >
                    <Text
                      style={{
                        color: '#FFFFFF',
                        fontSize: scaled(12),
                        fontFamily,
                        fontWeight: '700',
                      }}
                    >
                      + Add custom reminder
                    </Text>
                  </SpringPressable>
                </View>
              </View>

              {/* Active Reminders List */}
              {remindersList.length === 0 ? (
                <Text
                  style={{
                    fontSize: scaled(12.5),
                    fontFamily,
                    color: palette.textMuted,
                    marginTop: 2,
                  }}
                >
                  No reminders scheduled for this activity.
                </Text>
              ) : (
                <View style={{ gap: 6, marginTop: 2 }}>
                  {remindersList.map((rem) => (
                    <View
                      key={rem.minutesBefore}
                      style={[
                        styles.activeRemRow,
                        {
                          backgroundColor: palette.bgElevated,
                          borderColor: palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          flex: 1,
                          fontSize: scaled(13),
                          fontFamily,
                          fontWeight: '600',
                          color: rem.enabled ? palette.textPrimary : palette.textMuted,
                        }}
                      >
                        {formatReminderOffsetLabel(rem.minutesBefore)}
                      </Text>
                      <Switch
                        value={rem.enabled}
                        onValueChange={(v) =>
                          setRemindersList((prev) =>
                            prev.map((item) =>
                              item.minutesBefore === rem.minutesBefore
                                ? { ...item, enabled: v }
                                : item
                            )
                          )
                        }
                      />
                      <Pressable
                        onPress={() =>
                          setRemindersList((prev) =>
                            prev.filter((item) => item.minutesBefore !== rem.minutesBefore)
                          )
                        }
                        hitSlop={6}
                      >
                        <Text
                          style={{
                            color: palette.danger,
                            fontSize: scaled(12),
                            fontFamily,
                            fontWeight: '700',
                          }}
                        >
                          Remove
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Bottom Save Button (stays comfortably above keyboard) */}
            <SpringPressable
              haptic="medium"
              onPress={() => void handleSave()}
              style={[styles.bottomSaveBtn, { backgroundColor: palette.accentCoral }]}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: scaled(15),
                  fontFamily,
                  fontWeight: '700',
                }}
              >
                {editingActivity ? 'Save Changes' : 'Save Activity'}
              </Text>
            </SpringPressable>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: Platform.OS === 'ios' ? 48 : 20 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  form: { padding: 18, gap: 11 },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  label: { fontWeight: '700', marginTop: 4 },
  subLabel: { fontWeight: '700', marginBottom: 4 },
  sectionHeading: { fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    gap: 10,
    marginTop: 4,
  },
  pickerSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  deadlineBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 999,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  weekdayLabel: {
    width: '14%',
    textAlign: 'center',
    fontWeight: '700',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDayCell: {
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
    marginVertical: 2,
  },
  timeStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
  },
  stepBtn: {
    width: 32,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meridiemBox: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  meridiemBtn: {
    paddingHorizontal: 11,
    paddingVertical: 11,
  },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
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
    gap: 10,
  },
  customBuilderBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    gap: 10,
  },
  offsetGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  offsetCol: {
    flex: 1,
  },
  offsetStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 9,
    overflow: 'hidden',
  },
  offsetMiniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  customPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addReminderBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7.5,
    borderRadius: 9,
  },
  activeRemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  bottomSaveBtn: {
    marginTop: 10,
    paddingVertical: 14,
    borderRadius: 13,
    alignItems: 'center',
  },
});
