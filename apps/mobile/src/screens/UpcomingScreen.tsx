import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Modal,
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
  type ActivitySortMode,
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

const SORT_OPTIONS: Array<{ id: ActivitySortMode; label: string }> = [
  { id: 'deadline', label: 'Deadline' },
  { id: 'priority', label: 'Priority' },
  { id: 'updated', label: 'Recently Updated' },
];

export function UpcomingScreen({ onEdit, onAdd }: UpcomingScreenProps) {
  const {
    state,
    palette,
    fontFamily,
    scaled,
    toggleComplete,
    toggleArchived,
    toggleSubtask,
    removeActivity,
  } = useMobileNoteify();

  const [view, setView] = useState<ActivityViewFilter>('upcoming');
  const [priorityFilter, setPriorityFilter] = useState<Priority | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<ActivitySortMode>('deadline');
  const [filterOpen, setFilterOpen] = useState(false);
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

  const categories = useMemo(
    () => state.categories.filter((c) => !c.deletedAt),
    [state.categories]
  );
  const tags = useMemo(
    () => state.tags.filter((t) => !t.deletedAt),
    [state.tags]
  );
  const categoriesMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const tagsMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const activeFilterCount =
    (priorityFilter ? 1 : 0) +
    (categoryFilter ? 1 : 0) +
    (tagFilter ? 1 : 0) +
    (sortBy !== 'deadline' ? 1 : 0);

  const resetFilters = () => {
    setPriorityFilter(null);
    setCategoryFilter(null);
    setTagFilter(null);
    setSortBy('deadline');
  };

  const items = useMemo(
    () =>
      filterAndSortActivities(state.activities, {
        search,
        view,
        priority: priorityFilter,
        categoryId: categoryFilter,
        tagId: tagFilter,
        sortBy,
      }),
    [state.activities, search, view, priorityFilter, categoryFilter, tagFilter, sortBy]
  );

  const timeFormat = state.preferences.timeFormat ?? '12h';

  return (
    <View style={[styles.root, { backgroundColor: palette.bgCanvas }]}>
      <View style={styles.headerBlock}>
        <Text
          style={[
            styles.eyebrow,
            { color: palette.accentCoral, fontSize: scaled(11), fontFamily },
          ]}
        >
          PERSONAL DEADLINE DESK
        </Text>
        <Text
          style={[
            styles.title,
            { color: palette.textPrimary, fontSize: scaled(28), fontFamily },
          ]}
        >
          Upcoming
        </Text>

        {/* Search + Filter Button Row */}
        <View style={styles.searchRow}>
          <TextInput
            placeholder="Search deadlines, Markdown notes, subtasks..."
            placeholderTextColor={palette.textMuted}
            value={search}
            onChangeText={setSearch}
            style={[
              styles.searchInput,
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

          <SpringPressable
            accessibilityLabel="Filter activities"
            haptic="selection"
            scaleTo={0.93}
            onPress={() => setFilterOpen(true)}
            style={[
              styles.filterBtn,
              {
                backgroundColor:
                  activeFilterCount > 0 ? palette.accentCoral : palette.bgSurface,
                borderColor:
                  activeFilterCount > 0 ? palette.accentCoral : palette.borderSubtle,
              },
            ]}
          >
            <Text
              style={{
                fontSize: scaled(13),
                fontFamily,
                fontWeight: '700',
                color: activeFilterCount > 0 ? '#FFFFFF' : palette.textPrimary,
              }}
            >
              Filter
            </Text>
            {activeFilterCount > 0 && (
              <View style={styles.filterBadge}>
                <Text
                  style={{
                    fontSize: scaled(11),
                    fontFamily,
                    fontWeight: '800',
                    color: palette.accentCoral,
                  }}
                >
                  {activeFilterCount}
                </Text>
              </View>
            )}
          </SpringPressable>
        </View>

        {/* View Tabs */}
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
                    fontSize: scaled(12),
                    fontFamily,
                    fontWeight: '600',
                    color: active ? palette.bgCanvas : palette.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>
              </SpringPressable>
            );
          })}
        </ScrollView>

        {/* Active Filter Summary Chips */}
        {activeFilterCount > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.activeChipRow}
          >
            {priorityFilter && (
              <SpringPressable
                haptic="selection"
                onPress={() => setPriorityFilter(null)}
                style={[
                  styles.activeFilterChip,
                  {
                    backgroundColor: palette.accentCoralSoft,
                    borderColor: palette.accentCoral,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(11.5),
                    fontFamily,
                    fontWeight: '700',
                    color: palette.accentCoral,
                  }}
                >
                  Priority: {PRIORITY_META[priorityFilter].label} ×
                </Text>
              </SpringPressable>
            )}

            {categoryFilter && categoriesMap.get(categoryFilter) && (
              <SpringPressable
                haptic="selection"
                onPress={() => setCategoryFilter(null)}
                style={[
                  styles.activeFilterChip,
                  {
                    backgroundColor: palette.accentSageSoft,
                    borderColor: palette.accentSage,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(11.5),
                    fontFamily,
                    fontWeight: '700',
                    color: palette.accentSage,
                  }}
                >
                  {categoriesMap.get(categoryFilter)?.name} ×
                </Text>
              </SpringPressable>
            )}

            {tagFilter && tagsMap.get(tagFilter) && (
              <SpringPressable
                haptic="selection"
                onPress={() => setTagFilter(null)}
                style={[
                  styles.activeFilterChip,
                  {
                    backgroundColor: palette.bgSubtle,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(11.5),
                    fontFamily,
                    fontWeight: '700',
                    color: palette.textPrimary,
                  }}
                >
                  #{tagsMap.get(tagFilter)?.name} ×
                </Text>
              </SpringPressable>
            )}

            {sortBy !== 'deadline' && (
              <SpringPressable
                haptic="selection"
                onPress={() => setSortBy('deadline')}
                style={[
                  styles.activeFilterChip,
                  {
                    backgroundColor: palette.bgSubtle,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(11.5),
                    fontFamily,
                    fontWeight: '700',
                    color: palette.textPrimary,
                  }}
                >
                  Sort: {SORT_OPTIONS.find((s) => s.id === sortBy)?.label} ×
                </Text>
              </SpringPressable>
            )}

            <SpringPressable
              haptic="light"
              onPress={resetFilters}
              style={[
                styles.activeFilterChip,
                {
                  backgroundColor: palette.dangerSoft,
                  borderColor: palette.danger,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: scaled(11.5),
                  fontFamily,
                  fontWeight: '700',
                  color: palette.danger,
                }}
              >
                Reset all
              </Text>
            </SpringPressable>
          </ScrollView>
        )}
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
              <Text
                style={[
                  styles.emptyHeading,
                  { color: palette.textPrimary, fontSize: scaled(19), fontFamily },
                ]}
              >
                {activeFilterCount > 0
                  ? 'No activities match these filters.'
                  : 'Make room for what matters.'}
              </Text>
              <Text
                style={[
                  styles.emptySub,
                  { color: palette.textMuted, fontSize: scaled(13.5), fontFamily },
                ]}
              >
                {activeFilterCount > 0
                  ? 'Try clearing one or more filters to see your scheduled deadlines.'
                  : 'Plan an activity offline or synced—Noteify keeps it visible and schedules native device alarms ahead of time.'}
              </Text>
              <SpringPressable
                haptic="light"
                onPress={activeFilterCount > 0 ? resetFilters : onAdd}
                style={[styles.primaryBtn, { backgroundColor: palette.accentCoral }]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { fontSize: scaled(14), fontFamily },
                  ]}
                >
                  {activeFilterCount > 0 ? 'Reset filters' : '+ Add activity'}
                </Text>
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
                          fontSize: scaled(16.5),
                          fontFamily,
                          textDecorationLine: item.completed ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[
                        styles.cardDate,
                        {
                          color: palette.accentCoral,
                          fontSize: scaled(12.5),
                          fontFamily,
                        },
                      ]}
                    >
                      {formatDeadlineDisplay(item.deadline, timeFormat)}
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
                        fontSize: scaled(11),
                        fontFamily,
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
                          fontSize: scaled(11),
                          fontFamily,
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
                          fontSize: scaled(11),
                          fontFamily,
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
                        <Text
                          style={{
                            fontSize: scaled(11),
                            fontFamily,
                            color: palette.textMuted,
                          }}
                        >
                          #{tag.name}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {notePreview ? (
                  <Text
                    style={[
                      styles.notePreview,
                      {
                        color: palette.textSecondary,
                        fontSize: scaled(13.5),
                        fontFamily,
                      },
                    ]}
                  >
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
                            fontSize: scaled(13),
                            fontFamily,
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
                  <Text
                    style={[
                      styles.reminderText,
                      {
                        color: palette.accentSage,
                        fontSize: scaled(12),
                        fontFamily,
                      },
                    ]}
                  >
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
                        fontSize: scaled(13),
                        fontFamily,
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

      {/* Filter Selection Modal */}
      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setFilterOpen(false)} />
          <View
            style={[
              styles.filterSheet,
              {
                backgroundColor: palette.bgCanvas,
                borderTopColor: palette.borderStrong,
              },
            ]}
          >
            <View
              style={[
                styles.filterSheetHeader,
                { borderBottomColor: palette.borderSubtle },
              ]}
            >
              <Text
                style={{
                  fontSize: scaled(17),
                  fontFamily,
                  fontWeight: '700',
                  color: palette.textPrimary,
                }}
              >
                Filter & Sort
              </Text>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                {activeFilterCount > 0 && (
                  <Pressable onPress={resetFilters}>
                    <Text
                      style={{
                        fontSize: scaled(13),
                        fontFamily,
                        fontWeight: '700',
                        color: palette.danger,
                      }}
                    >
                      Reset
                    </Text>
                  </Pressable>
                )}
                <Pressable onPress={() => setFilterOpen(false)}>
                  <Text
                    style={{
                      fontSize: scaled(14),
                      fontFamily,
                      fontWeight: '700',
                      color: palette.accentCoral,
                    }}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.filterSheetBody}>
              {/* Priority */}
              <Text
                style={[
                  styles.filterGroupLabel,
                  { color: palette.textPrimary, fontSize: scaled(13), fontFamily },
                ]}
              >
                Priority
              </Text>
              <View style={styles.filterChipWrap}>
                <SpringPressable
                  haptic="selection"
                  onPress={() => setPriorityFilter(null)}
                  style={[
                    styles.filterChoiceChip,
                    {
                      backgroundColor:
                        priorityFilter === null ? palette.textPrimary : palette.bgSurface,
                      borderColor:
                        priorityFilter === null ? palette.textPrimary : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: scaled(12.5),
                      fontFamily,
                      fontWeight: '600',
                      color:
                        priorityFilter === null ? palette.bgCanvas : palette.textSecondary,
                    }}
                  >
                    All
                  </Text>
                </SpringPressable>
                {(['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => {
                  const active = priorityFilter === p;
                  return (
                    <SpringPressable
                      key={p}
                      haptic="selection"
                      onPress={() => setPriorityFilter(active ? null : p)}
                      style={[
                        styles.filterChoiceChip,
                        {
                          backgroundColor: active
                            ? palette.accentCoral
                            : palette.bgSurface,
                          borderColor: active
                            ? palette.accentCoral
                            : palette.borderSubtle,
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
                    </SpringPressable>
                  );
                })}
              </View>

              {/* Category */}
              <Text
                style={[
                  styles.filterGroupLabel,
                  { color: palette.textPrimary, fontSize: scaled(13), fontFamily },
                ]}
              >
                Category
              </Text>
              <View style={styles.filterChipWrap}>
                <SpringPressable
                  haptic="selection"
                  onPress={() => setCategoryFilter(null)}
                  style={[
                    styles.filterChoiceChip,
                    {
                      backgroundColor:
                        categoryFilter === null ? palette.textPrimary : palette.bgSurface,
                      borderColor:
                        categoryFilter === null ? palette.textPrimary : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: scaled(12.5),
                      fontFamily,
                      fontWeight: '600',
                      color:
                        categoryFilter === null ? palette.bgCanvas : palette.textSecondary,
                    }}
                  >
                    All categories
                  </Text>
                </SpringPressable>
                {categories.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <SpringPressable
                      key={cat.id}
                      haptic="selection"
                      onPress={() => setCategoryFilter(active ? null : cat.id)}
                      style={[
                        styles.filterChoiceChip,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          backgroundColor: active
                            ? palette.accentSage
                            : palette.bgSurface,
                          borderColor: active ? palette.accentSage : palette.borderSubtle,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: active ? '#FFFFFF' : cat.color,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: scaled(12.5),
                          fontFamily,
                          fontWeight: '600',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {cat.name}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </View>

              {/* Tag */}
              <Text
                style={[
                  styles.filterGroupLabel,
                  { color: palette.textPrimary, fontSize: scaled(13), fontFamily },
                ]}
              >
                Tag
              </Text>
              <View style={styles.filterChipWrap}>
                <SpringPressable
                  haptic="selection"
                  onPress={() => setTagFilter(null)}
                  style={[
                    styles.filterChoiceChip,
                    {
                      backgroundColor:
                        tagFilter === null ? palette.textPrimary : palette.bgSurface,
                      borderColor:
                        tagFilter === null ? palette.textPrimary : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: scaled(12.5),
                      fontFamily,
                      fontWeight: '600',
                      color: tagFilter === null ? palette.bgCanvas : palette.textSecondary,
                    }}
                  >
                    All tags
                  </Text>
                </SpringPressable>
                {tags.map((tag) => {
                  const active = tagFilter === tag.id;
                  return (
                    <SpringPressable
                      key={tag.id}
                      haptic="selection"
                      onPress={() => setTagFilter(active ? null : tag.id)}
                      style={[
                        styles.filterChoiceChip,
                        {
                          backgroundColor: active
                            ? palette.accentCoralSoft
                            : palette.bgSurface,
                          borderColor: active
                            ? palette.accentCoral
                            : palette.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: scaled(12.5),
                          fontFamily,
                          fontWeight: '600',
                          color: active ? palette.accentCoral : palette.textSecondary,
                        }}
                      >
                        #{tag.name}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </View>

              {/* Sort By */}
              <Text
                style={[
                  styles.filterGroupLabel,
                  { color: palette.textPrimary, fontSize: scaled(13), fontFamily },
                ]}
              >
                Sort By
              </Text>
              <View style={styles.filterChipWrap}>
                {SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <SpringPressable
                      key={opt.id}
                      haptic="selection"
                      onPress={() => setSortBy(opt.id)}
                      style={[
                        styles.filterChoiceChip,
                        {
                          backgroundColor: active
                            ? palette.textPrimary
                            : palette.bgSurface,
                          borderColor: active
                            ? palette.textPrimary
                            : palette.borderSubtle,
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
                        {opt.label}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </View>

              <SpringPressable
                haptic="light"
                onPress={() => setFilterOpen(false)}
                style={[
                  styles.applyBtn,
                  { backgroundColor: palette.accentCoral },
                ]}
              >
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: scaled(14.5),
                    fontFamily,
                    fontWeight: '700',
                  }}
                >
                  Show {items.length} {items.length === 1 ? 'activity' : 'activities'}
                </Text>
              </SpringPressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBlock: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  title: { fontWeight: '700', marginTop: 2, marginBottom: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  pillRow: { gap: 7, paddingTop: 11, paddingBottom: 6 },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6.5,
  },
  activeChipRow: { gap: 6, paddingTop: 4, paddingBottom: 6 },
  activeFilterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
  },
  listContent: { paddingHorizontal: 18, paddingBottom: 100, gap: 12 },
  emptyCard: {
    marginTop: 18,
    padding: 28,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
  },
  emptyHeading: { fontWeight: '700', textAlign: 'center' },
  emptySub: {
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
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700' },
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
  cardTitle: { fontWeight: '700' },
  cardDate: { fontWeight: '600', marginTop: 4 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 11 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  notePreview: { lineHeight: 19, marginTop: 10 },
  subtaskSection: { marginTop: 10, gap: 6 },
  subtaskRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reminderText: { fontWeight: '600', marginTop: 10 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'flex-end',
  },
  filterSheet: {
    maxHeight: '80%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  filterSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  filterSheetBody: {
    padding: 18,
    paddingBottom: 34,
    gap: 10,
  },
  filterGroupLabel: {
    fontWeight: '700',
    marginTop: 4,
  },
  filterChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChoiceChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7.5,
  },
  applyBtn: {
    marginTop: 14,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
});
