import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  PRIORITY_META,
  type Activity,
  type ActivityViewFilter,
  type Priority,
  filterAndSortActivities,
  formatDeadlineDisplay,
  formatRecurrenceLabel,
  formatRelativeDeadline,
  stripMarkdownPreview,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { IosCardOverflowMenu, SpringPressable } from '../components/IosMotion';

interface UpcomingScreenProps {
  onEdit: (activity: Activity) => void;
  onAdd: () => void;
}

const VIEW_ORDER: ActivityViewFilter[] = [
  'upcoming',
  'today',
  'overdue',
  'completed',
  'all',
];

export function UpcomingScreen({ onEdit, onAdd }: UpcomingScreenProps) {
  const {
    state,
    palette,
    toggleComplete,
    toggleArchived,
    toggleSubtask,
    removeActivity,
  } = useMobileNoteify();

  const [view, setView] = useState<ActivityViewFilter>('upcoming');
  const [priorityFilter, setPriorityFilter] = useState<Priority | null>(null);
  const [search, setSearch] = useState('');

  const prevViewIndex = useRef(0);
  const listSlideX = useRef(new Animated.Value(0)).current;
  const listOpacity = useRef(new Animated.Value(1)).current;

  const handleSelectView = (nextView: ActivityViewFilter) => {
    if (nextView === view) return;
    const nextIdx = VIEW_ORDER.indexOf(nextView);
    const dir = nextIdx >= prevViewIndex.current ? 1 : -1;
    prevViewIndex.current = nextIdx;
    setView(nextView);

    listSlideX.setValue(dir * 18);
    listOpacity.setValue(0.35);
    Animated.parallel([
      Animated.timing(listSlideX, {
        toValue: 0,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(listOpacity, {
        toValue: 1,
        duration: 190,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    listSlideX.setValue(0);
    listOpacity.setValue(1);
  }, [listSlideX, listOpacity]);

  const categoriesMap = useMemo(
    () => new Map(state.categories.filter((c) => !c.deletedAt).map((c) => [c.id, c])),
    [state.categories]
  );
  const tagsMap = useMemo(
    () => new Map(state.tags.filter((t) => !t.deletedAt).map((t) => [t.id, t])),
    [state.tags]
  );

  const items = useMemo(
    () =>
      filterAndSortActivities(state.activities, {
        search,
        view,
        priority: priorityFilter,
        sortBy: 'deadline',
      }),
    [state.activities, search, view, priorityFilter]
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.bgCanvas }]}>
      <View style={styles.headerBlock}>
        <Text style={[styles.eyebrow, { color: palette.accentCoral }]}>
          PERSONAL DEADLINE DESK
        </Text>
        <Text style={[styles.title, { color: palette.textPrimary }]}>Upcoming</Text>

        <TextInput
          placeholder="Search deadlines, Markdown notes, subtasks..."
          placeholderTextColor={palette.textMuted}
          value={search}
          onChangeText={setSearch}
          style={[
            styles.searchInput,
            {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
              color: palette.textPrimary,
            },
          ]}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {(
            [
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'today', label: 'Today' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'completed', label: 'Done' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            return (
              <SpringPressable
                key={tab.id}
                haptic="selection"
                scaleTo={0.94}
                onPress={() => handleSelectView(tab.id)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? palette.textPrimary : palette.bgSurface,
                    borderColor: active ? palette.textPrimary : palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: active ? palette.bgCanvas : palette.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>
              </SpringPressable>
            );
          })}

          {(['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => {
            const active = priorityFilter === p;
            return (
              <SpringPressable
                key={p}
                haptic="selection"
                scaleTo={0.94}
                onPress={() => setPriorityFilter(active ? null : p)}
                style={[
                  styles.pill,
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
                  {PRIORITY_META[p].label}
                </Text>
              </SpringPressable>
            );
          })}
        </ScrollView>
      </View>

      <Animated.View
        style={{
          flex: 1,
          opacity: listOpacity,
          transform: [{ translateX: listSlideX }],
        }}
      >
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  borderColor: palette.borderStrong,
                  backgroundColor: palette.bgSurface,
                },
              ]}
            >
              <Text style={[styles.emptyHeading, { color: palette.textPrimary }]}>
                Make room for what matters.
              </Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                Plan an activity offline or synced—Noteify keeps it visible and schedules
                native device alarms ahead of time.
              </Text>
              <SpringPressable
                haptic="light"
                onPress={onAdd}
                style={[styles.primaryBtn, { backgroundColor: palette.accentCoral }]}
              >
                <Text style={styles.primaryBtnText}>+ Add activity</Text>
              </SpringPressable>
            </View>
          }
          renderItem={({ item }) => {
            const rel = formatRelativeDeadline(item.deadline);
            const category = item.categoryId ? categoriesMap.get(item.categoryId) : null;
            const recLabel = formatRecurrenceLabel(item.recurrenceRule);
            const notePreview = item.richNotes
              ? stripMarkdownPreview(item.richNotes, 160)
              : '';
            const enabledReminders = item.reminders.filter((r) => r.enabled);

            return (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: palette.bgSurface,
                    borderColor: palette.borderSubtle,
                    opacity: item.completed ? 0.68 : 1,
                  },
                ]}
              >
                {/* Top Row: Title + Date on Left, Triple-Dot Overflow Menu on Top-Right */}
                <View style={styles.cardTopRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text
                      style={[
                        styles.cardTitle,
                        {
                          color: palette.textPrimary,
                          textDecorationLine: item.completed ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text style={[styles.cardDate, { color: palette.accentCoral }]}>
                      {formatDeadlineDisplay(item.deadline)}
                      {!item.completed ? ` · ${rel.text}` : ''}
                    </Text>
                  </View>

                  <IosCardOverflowMenu
                    palette={palette}
                    isArchived={item.archived}
                    onEdit={() => onEdit(item)}
                    onArchiveToggle={() => void toggleArchived(item.id)}
                    onDelete={() => void removeActivity(item.id)}
                  />
                </View>

                {/* Badges */}
                <View style={styles.badgeWrap}>
                  <View style={[styles.badge, { backgroundColor: palette.bgSubtle }]}>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color: palette.textSecondary,
                      }}
                    >
                      {PRIORITY_META[item.priority].label}
                    </Text>
                  </View>

                  {category && (
                    <View style={[styles.badge, { backgroundColor: palette.bgSubtle }]}>
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: category.color,
                          marginRight: 5,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: palette.textSecondary,
                        }}
                      >
                        {category.name}
                      </Text>
                    </View>
                  )}

                  {recLabel && (
                    <View
                      style={[styles.badge, { backgroundColor: palette.accentSageSoft }]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: palette.accentSage,
                        }}
                      >
                        ↻ {recLabel}
                      </Text>
                    </View>
                  )}

                  {item.tagIds.map((tid) => {
                    const tag = tagsMap.get(tid);
                    if (!tag) return null;
                    return (
                      <View
                        key={tid}
                        style={[styles.badge, { backgroundColor: palette.bgSubtle }]}
                      >
                        <Text style={{ fontSize: 11, color: palette.textMuted }}>
                          #{tag.name}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {notePreview ? (
                  <Text style={[styles.notePreview, { color: palette.textSecondary }]}>
                    {notePreview}
                  </Text>
                ) : null}

                {/* Interactive Subtasks */}
                {item.subtasks.length > 0 && (
                  <View style={styles.subtaskSection}>
                    {item.subtasks.map((st) => (
                      <SpringPressable
                        key={st.id}
                        haptic="selection"
                        scaleTo={0.98}
                        onPress={() => void toggleSubtask(item.id, st.id)}
                        style={styles.subtaskRow}
                      >
                        <Text style={{ color: palette.accentSage, fontWeight: '700' }}>
                          {st.completed ? '☑' : '☐'}
                        </Text>
                        <Text
                          style={{
                            fontSize: 13,
                            color: st.completed
                              ? palette.textMuted
                              : palette.textSecondary,
                            textDecorationLine: st.completed ? 'line-through' : 'none',
                          }}
                        >
                          {st.title}
                        </Text>
                      </SpringPressable>
                    ))}
                  </View>
                )}

                {enabledReminders.length > 0 && (
                  <Text style={[styles.reminderText, { color: palette.accentSage }]}>
                    Reminders: {enabledReminders.map((r) => r.label).join(' · ')}
                  </Text>
                )}

                {/* Bottom Row: Single Clean "Done" (or "Undo") Button */}
                <View
                  style={[styles.cardActions, { borderTopColor: palette.borderSubtle }]}
                >
                  <SpringPressable
                    haptic={item.completed ? 'light' : 'success'}
                    scaleTo={0.94}
                    onPress={() => void toggleComplete(item.id)}
                    style={[
                      styles.doneButton,
                      item.completed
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
                        fontSize: 13,
                        fontWeight: '700',
                        color: item.completed
                          ? palette.textSecondary
                          : palette.accentSage,
                      }}
                    >
                      {item.completed ? '↩ Undo' : '✓ Done'}
                    </Text>
                  </SpringPressable>
                </View>
              </View>
            );
          }}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBlock: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 8 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  title: { fontSize: 28, fontWeight: '700', marginTop: 2, marginBottom: 12 },
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  pillRow: { gap: 7, paddingVertical: 11 },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6.5,
  },
  listContent: { paddingHorizontal: 18, paddingBottom: 100, gap: 12 },
  emptyCard: {
    marginTop: 18,
    padding: 28,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
  },
  emptyHeading: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
    lineHeight: 20,
  },
  primaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontSize: 16.5, fontWeight: '700' },
  cardDate: { fontSize: 12.5, fontWeight: '600', marginTop: 4 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 11 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  notePreview: { fontSize: 13.5, lineHeight: 19, marginTop: 10 },
  subtaskSection: { marginTop: 10, gap: 6 },
  subtaskRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reminderText: { fontSize: 12, fontWeight: '600', marginTop: 10 },
  cardActions: {
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  doneButton: {
    paddingHorizontal: 16,
    paddingVertical: 7.5,
    borderRadius: 999,
    borderWidth: 1,
  },
});
