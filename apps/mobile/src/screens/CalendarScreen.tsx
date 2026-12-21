import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  type Activity,
  formatTimeDisplay,
  groupActivitiesByDate,
  toLocalDateKey,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { IosCardOverflowMenu, SpringPressable } from '../components/IosMotion';

interface CalendarScreenProps {
  onEdit: (activity: Activity) => void;
  onAddForDate: (dateKey: string) => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function CalendarScreen({ onEdit, onAddForDate }: CalendarScreenProps) {
  const {
    state,
    palette,
    fontFamily,
    scaled,
    toggleComplete,
    toggleArchived,
    removeActivity,
  } = useMobileNoteify();
  const todayKey = toLocalDateKey(new Date().toISOString());

  const [cursorMonth, setCursorMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const grouped = useMemo(
    () =>
      groupActivitiesByDate(
        state.activities.filter((a) => !a.deletedAt && !a.archived)
      ),
    [state.activities]
  );

  const cells = useMemo(() => {
    const y = cursorMonth.getFullYear();
    const m = cursorMonth.getMonth();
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
  }, [cursorMonth]);

  const monthTitle = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(cursorMonth);

  const selectedItems = grouped[selectedDateKey] ?? [];
  const timeFormat = state.preferences.timeFormat ?? '12h';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.container}
    >
      <Text
        style={[
          styles.eyebrow,
          { color: palette.accentCoral, fontSize: scaled(11), fontFamily },
        ]}
      >
        HORIZON
      </Text>
      <Text
        style={[
          styles.heading,
          { color: palette.textPrimary, fontSize: scaled(28), fontFamily },
        ]}
      >
        Calendar
      </Text>

      <View
        style={[
          styles.calendarCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <View style={styles.monthHeader}>
          <SpringPressable
            haptic="selection"
            scaleTo={0.88}
            onPress={() =>
              setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
            }
            style={styles.navBtn}
          >
            <Text style={{ fontSize: scaled(19), fontFamily, color: palette.textPrimary }}>
              ‹
            </Text>
          </SpringPressable>
          <Text
            style={[
              styles.monthLabel,
              { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
            ]}
          >
            {monthTitle}
          </Text>
          <SpringPressable
            haptic="selection"
            scaleTo={0.88}
            onPress={() =>
              setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
            }
            style={styles.navBtn}
          >
            <Text style={{ fontSize: scaled(19), fontFamily, color: palette.textPrimary }}>
              ›
            </Text>
          </SpringPressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((w, i) => (
            <Text
              key={i}
              style={[
                styles.weekdayText,
                { color: palette.textMuted, fontSize: scaled(11), fontFamily },
              ]}
            >
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((cell) => {
            const items = grouped[cell.key] ?? [];
            const selected = cell.key === selectedDateKey;
            const isToday = cell.key === todayKey;
            return (
              <View key={cell.key} style={{ width: '14.28%', padding: 1.5 }}>
                <SpringPressable
                  haptic="selection"
                  scaleTo={0.92}
                  onPress={() => setSelectedDateKey(cell.key)}
                  style={[
                    styles.dayCell,
                    {
                      backgroundColor: selected
                        ? palette.accentCoralSoft
                        : palette.bgElevated,
                      borderColor:
                        selected || isToday ? palette.accentCoral : 'transparent',
                      opacity: cell.inMonth ? 1 : 0.35,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: scaled(12.5),
                      fontFamily,
                      fontWeight: selected ? '700' : '500',
                      color: palette.textPrimary,
                    }}
                  >
                    {cell.date.getDate()}
                  </Text>
                  <View style={styles.dotRow}>
                    {items.slice(0, 3).map((act) => (
                      <View
                        key={act.id}
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 3,
                          backgroundColor: act.completed
                            ? palette.accentSage
                            : palette.accentCoral,
                        }}
                      />
                    ))}
                  </View>
                </SpringPressable>
              </View>
            );
          })}
        </View>
      </View>

      {/* Selected Date Agenda */}
      <View
        style={[
          styles.agendaCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <View style={styles.agendaHeader}>
          <View>
            <Text
              style={{
                fontSize: scaled(11),
                fontFamily,
                fontWeight: '700',
                color: palette.textMuted,
              }}
            >
              SELECTED DATE
            </Text>
            <Text
              style={{
                fontSize: scaled(17),
                fontFamily,
                fontWeight: '700',
                color: palette.textPrimary,
              }}
            >
              {selectedDateKey}
            </Text>
          </View>
          <SpringPressable
            haptic="light"
            onPress={() => onAddForDate(selectedDateKey)}
            style={[styles.planBtn, { backgroundColor: palette.accentCoral }]}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: scaled(12.5),
                fontFamily,
                fontWeight: '700',
              }}
            >
              + Plan here
            </Text>
          </SpringPressable>
        </View>

        {selectedItems.length === 0 ? (
          <Text
            style={{
              color: palette.textMuted,
              fontSize: scaled(13.5),
              fontFamily,
              marginTop: 8,
            }}
          >
            No deadlines scheduled on this date.
          </Text>
        ) : (
          selectedItems.map((act) => (
            <View
              key={act.id}
              style={[styles.agendaItem, { borderTopColor: palette.borderSubtle }]}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: scaled(14.5),
                    fontFamily,
                    fontWeight: '600',
                    color: palette.textPrimary,
                    textDecorationLine: act.completed ? 'line-through' : 'none',
                  }}
                >
                  {act.title}
                </Text>
                <Text
                  style={{
                    fontSize: scaled(12),
                    fontFamily,
                    color: palette.textMuted,
                    marginTop: 2,
                  }}
                >
                  {formatTimeDisplay(act.deadline, timeFormat)}
                </Text>
              </View>

              <SpringPressable
                haptic={act.completed ? 'light' : 'success'}
                scaleTo={0.93}
                onPress={() => void toggleComplete(act.id)}
                style={[
                  styles.doneChip,
                  act.completed
                    ? {
                        backgroundColor: palette.bgElevated,
                        borderColor: palette.borderStrong,
                      }
                    : {
                        backgroundColor: palette.accentSageSoft,
                        borderColor: palette.accentSage,
                      },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(12),
                    fontFamily,
                    fontWeight: '700',
                    color: act.completed ? palette.textSecondary : palette.accentSage,
                  }}
                >
                  {act.completed ? 'Undo' : 'Done'}
                </Text>
              </SpringPressable>

              <IosCardOverflowMenu
                palette={palette}
                isArchived={act.archived}
                onEdit={() => onEdit(act)}
                onArchiveToggle={() => void toggleArchived(act.id)}
                onDelete={() => void removeActivity(act.id)}
              />
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 100 },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  heading: { fontWeight: '700', marginTop: 2, marginBottom: 14 },
  calendarCard: { borderWidth: 1, borderRadius: 18, padding: 14 },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthLabel: { fontWeight: '700' },
  navBtn: { paddingHorizontal: 12, paddingVertical: 4 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6 },
  weekdayText: { width: '14%', textAlign: 'center', fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    minHeight: 45,
    padding: 5,
    borderRadius: 9,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  dotRow: { flexDirection: 'row', gap: 3 },
  agendaCard: { marginTop: 14, borderWidth: 1, borderRadius: 18, padding: 15 },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  planBtn: { paddingHorizontal: 13, paddingVertical: 7.5, borderRadius: 10 },
  agendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  doneChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
