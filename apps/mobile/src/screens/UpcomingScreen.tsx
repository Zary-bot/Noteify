import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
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

interface UpcomingScreenProps {
  onEdit: (activity: Activity) => void;
  onAdd: () => void;
}

export function UpcomingScreen({ onEdit, onAdd }: UpcomingScreenProps) {
  const { state, palette, toggleComplete, toggleSubtask, removeActivity } = useMobileNoteify();

  const [view, setView] = useState<ActivityViewFilter>('upcoming');
  const [priorityFilter, setPriorityFilter] = useState<Priority | null>(null);
  const [search, setSearch] = useState('');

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
      {/* Search Bar */}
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

        {/* View Filter Pills */}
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
              <Pressable
                key={tab.id}
                onPress={() => setView(tab.id)}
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
              </Pressable>
            );
          })}

          {(['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => {
            const active = priorityFilter === p;
            return (
              <Pressable
                key={p}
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
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
            <Pressable
              onPress={onAdd}
              style={[styles.primaryBtn, { backgroundColor: palette.accentCoral }]}
            >
              <Text style={styles.primaryBtnText}>+ Add activity</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const rel = formatRelativeDeadline(item.deadline);
          const category = item.categoryId ? categoriesMap.get(item.categoryId) : null;
          const recLabel = formatRecurrenceLabel(item.recurrenceRule);
          const notePreview = item.richNotes ? stripMarkdownPreview(item.richNotes, 160) : '';
          const enabledReminders = item.reminders.filter((r) => r.enabled);

          return (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: palette.bgSurface,
                  borderColor: palette.borderSubtle,
                  opacity: item.completed ? 0.65 : 1,
                },
              ]}
            >
              <View style={styles.cardTopRow}>
                <Pressable
                  onPress={() => void toggleComplete(item.id)}
                  style={[
                    styles.checkbox,
                    {
                      borderColor: item.completed
                        ? palette.accentSage
                        : palette.borderStrong,
                      backgroundColor: item.completed
                        ? palette.accentSage
                        : palette.bgElevated,
                    },
                  ]}
                >
                  {item.completed && <Text style={styles.checkmark}>✓</Text>}
                </Pressable>

                <View style={{ flex: 1 }}>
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
              </View>

              {/* Badges */}
              <View style={styles.badgeWrap}>
                <View style={[styles.badge, { backgroundColor: palette.bgSubtle }]}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: palette.textSecondary }}>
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
                    <Text style={{ fontSize: 11, fontWeight: '600', color: palette.textSecondary }}>
                      {category.name}
                    </Text>
                  </View>
                )}

                {recLabel && (
                  <View style={[styles.badge, { backgroundColor: palette.accentSageSoft }]}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: palette.accentSage }}>
                      ↻ {recLabel}
                    </Text>
                  </View>
                )}

                {item.tagIds.map((tid) => {
                  const tag = tagsMap.get(tid);
                  if (!tag) return null;
                  return (
                    <View key={tid} style={[styles.badge, { backgroundColor: palette.bgSubtle }]}>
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
                    <Pressable
                      key={st.id}
                      onPress={() => void toggleSubtask(item.id, st.id)}
                      style={styles.subtaskRow}
                    >
                      <Text style={{ color: palette.accentSage, fontWeight: '700' }}>
                        {st.completed ? '☑' : '☐'}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          color: st.completed ? palette.textMuted : palette.textSecondary,
                          textDecorationLine: st.completed ? 'line-through' : 'none',
                        }}
                      >
                        {st.title}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {enabledReminders.length > 0 && (
                <Text style={[styles.reminderText, { color: palette.accentSage }]}>
                  Reminders: {enabledReminders.map((r) => r.label).join(' · ')}
                </Text>
              )}

              <View style={[styles.cardActions, { borderTopColor: palette.borderSubtle }]}>
                <Pressable onPress={() => onEdit(item)} style={styles.actionBtn}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: palette.textSecondary }}>
                    Edit
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void removeActivity(item.id)}
                  style={styles.actionBtn}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: palette.danger }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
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
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  pillRow: { gap: 7, paddingVertical: 11 },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    borderRadius: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  checkbox: {
    width: 23,
    height: 23,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkmark: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  cardDate: { fontSize: 12.5, fontWeight: '600', marginTop: 3 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  notePreview: { fontSize: 13.5, lineHeight: 19, marginTop: 10 },
  subtaskSection: { marginTop: 10, gap: 5 },
  subtaskRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reminderText: { fontSize: 12, fontWeight: '600', marginTop: 10 },
  cardActions: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
  },
  actionBtn: { paddingVertical: 2, paddingHorizontal: 4 },
});
