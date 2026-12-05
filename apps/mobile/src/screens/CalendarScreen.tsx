import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  type Activity,
  groupActivitiesByDate,
  toLocalDateKey,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';

interface CalendarScreenProps {
  onEdit: (activity: Activity) => void;
  onAddForDate: (dateKey: string) => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function CalendarScreen({ onEdit, onAddForDate }: CalendarScreenProps) {
  const { state, palette, toggleComplete } = useMobileNoteify();
  const todayKey = toLocalDateKey(new Date().toISOString());

  const [cursorMonth, setCursorMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const grouped = useMemo(
    () => groupActivitiesByDate(state.activities.filter((a) => !a.deletedAt)),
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

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.eyebrow, { color: palette.accentCoral }]}>HORIZON</Text>
      <Text style={[styles.heading, { color: palette.textPrimary }]}>Calendar</Text>

      <View
        style={[
          styles.calendarCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <View style={styles.monthHeader}>
          <Pressable
            onPress={() =>
              setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
            }
            style={styles.navBtn}
          >
            <Text style={{ fontSize: 18, color: palette.textPrimary }}>‹</Text>
          </Pressable>
          <Text style={[styles.monthLabel, { color: palette.textPrimary }]}>
            {monthTitle}
          </Text>
          <Pressable
            onPress={() =>
              setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
            }
            style={styles.navBtn}
          >
            <Text style={{ fontSize: 18, color: palette.textPrimary }}>›</Text>
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} style={[styles.weekdayText, { color: palette.textMuted }]}>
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
              <Pressable
                key={cell.key}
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
                    fontSize: 12.5,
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
              </Pressable>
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
            <Text style={{ fontSize: 11, fontWeight: '700', color: palette.textMuted }}>
              SELECTED DATE
            </Text>
            <Text style={{ fontSize: 17, fontWeight: '700', color: palette.textPrimary }}>
              {selectedDateKey}
            </Text>
          </View>
          <Pressable
            onPress={() => onAddForDate(selectedDateKey)}
            style={[styles.planBtn, { backgroundColor: palette.accentCoral }]}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
              + Plan here
            </Text>
          </Pressable>
        </View>

        {selectedItems.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13.5, marginTop: 8 }}>
            No deadlines scheduled on this date.
          </Text>
        ) : (
          selectedItems.map((act) => (
            <View
              key={act.id}
              style={[styles.agendaItem, { borderTopColor: palette.borderSubtle }]}
            >
              <Pressable onPress={() => void toggleComplete(act.id)}>
                <Text style={{ fontSize: 16, color: palette.accentSage }}>
                  {act.completed ? '☑' : '☐'}
                </Text>
              </Pressable>
              <Pressable onPress={() => onEdit(act)} style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: '600',
                    color: palette.textPrimary,
                    textDecorationLine: act.completed ? 'line-through' : 'none',
                  }}
                >
                  {act.title}
                </Text>
              </Pressable>
              <Text style={{ fontSize: 12, color: palette.textMuted }}>
                {new Date(act.deadline).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 100 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  heading: { fontSize: 28, fontWeight: '700', marginTop: 2, marginBottom: 14 },
  calendarCard: { borderWidth: 1, borderRadius: 18, padding: 14 },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthLabel: { fontSize: 16, fontWeight: '700' },
  navBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6 },
  weekdayText: { width: '14%', textAlign: 'center', fontSize: 11, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%',
    minHeight: 46,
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
  planBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9 },
  agendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
});
