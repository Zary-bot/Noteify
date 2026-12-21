import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CATEGORY_SWATCHES,
  type Activity,
  formatDeadlineDisplay,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { IosCardOverflowMenu, SpringPressable } from '../components/IosMotion';
import { useKeyboardInset } from '../hooks/useKeyboardInset';

interface OrganizeScreenProps {
  onEdit?: (activity: Activity) => void;
}

export function OrganizeScreen({ onEdit }: OrganizeScreenProps) {
  const {
    state,
    palette,
    fontFamily,
    scaled,
    saveCategory,
    removeCategory,
    saveTag,
    removeTag,
    toggleArchived,
    removeActivity,
  } = useMobileNoteify();

  const keyboardHeight = useKeyboardInset();
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState<string>(CATEGORY_SWATCHES[0]);
  const [tagName, setTagName] = useState('');

  const categories = state.categories.filter((c) => !c.deletedAt);
  const tags = state.tags.filter((t) => !t.deletedAt);
  const activeActivities = state.activities.filter(
    (a) => !a.deletedAt && !a.completed && !a.archived
  );
  const archivedActivities = state.activities
    .filter((a) => !a.deletedAt && a.archived)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const timeFormat = state.preferences.timeFormat ?? '12h';

  const handleAddCategory = async () => {
    if (!catName.trim()) return;
    await saveCategory({ name: catName.trim(), color: catColor });
    setCatName('');
  };

  const handleAddTag = async () => {
    if (!tagName.trim()) return;
    const swatch = CATEGORY_SWATCHES[tags.length % CATEGORY_SWATCHES.length];
    await saveTag({ name: tagName.trim(), color: swatch });
    setTagName('');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: palette.bgCanvas }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingBottom: 100 + keyboardHeight },
        ]}
      >
        <Text
          style={[
            styles.eyebrow,
            { color: palette.accentCoral, fontSize: scaled(11), fontFamily },
          ]}
        >
          STRUCTURE
        </Text>
        <Text
          style={[
            styles.heading,
            { color: palette.textPrimary, fontSize: scaled(28), fontFamily },
          ]}
        >
          Organize & Archive
        </Text>

        {/* Categories Section */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
            ]}
          >
            Categories
          </Text>

          <View style={styles.inlineRow}>
            <TextInput
              placeholder="New category..."
              placeholderTextColor={palette.textMuted}
              value={catName}
              onChangeText={setCatName}
              style={[
                styles.input,
                {
                  backgroundColor: palette.bgElevated,
                  borderColor: palette.borderSubtle,
                  color: palette.textPrimary,
                  fontSize: scaled(14),
                  fontFamily,
                },
              ]}
            />
            <SpringPressable
              haptic="light"
              onPress={() => void handleAddCategory()}
              style={[styles.addBtn, { backgroundColor: palette.accentCoral }]}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontWeight: '700',
                  fontSize: scaled(13),
                  fontFamily,
                }}
              >
                Add
              </Text>
            </SpringPressable>
          </View>

          <View style={styles.swatchRow}>
            {CATEGORY_SWATCHES.map((swatch) => (
              <SpringPressable
                key={swatch}
                haptic="selection"
                scaleTo={0.9}
                onPress={() => setCatColor(swatch)}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: swatch,
                    borderColor:
                      catColor === swatch ? palette.textPrimary : 'transparent',
                  },
                ]}
              >
                <View />
              </SpringPressable>
            ))}
          </View>

          {categories.map((cat) => {
            const count = activeActivities.filter((a) => a.categoryId === cat.id).length;
            return (
              <View
                key={cat.id}
                style={[styles.itemRow, { borderTopColor: palette.borderSubtle }]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: cat.color,
                    }}
                  />
                  <Text
                    style={{
                      fontWeight: '600',
                      fontSize: scaled(14),
                      fontFamily,
                      color: palette.textPrimary,
                    }}
                  >
                    {cat.name}
                  </Text>
                  <Text
                    style={{
                      fontSize: scaled(12),
                      fontFamily,
                      color: palette.textMuted,
                    }}
                  >
                    ({count})
                  </Text>
                </View>
                <SpringPressable
                  haptic="medium"
                  onPress={() => void removeCategory(cat.id)}
                >
                  <Text
                    style={{
                      fontSize: scaled(12),
                      fontFamily,
                      color: palette.danger,
                      fontWeight: '600',
                    }}
                  >
                    Remove
                  </Text>
                </SpringPressable>
              </View>
            );
          })}
        </View>

        {/* Tags Section */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
            ]}
          >
            Tags
          </Text>

          <View style={styles.inlineRow}>
            <TextInput
              placeholder="tag-name"
              placeholderTextColor={palette.textMuted}
              value={tagName}
              onChangeText={setTagName}
              style={[
                styles.input,
                {
                  backgroundColor: palette.bgElevated,
                  borderColor: palette.borderSubtle,
                  color: palette.textPrimary,
                  fontSize: scaled(14),
                  fontFamily,
                },
              ]}
            />
            <SpringPressable
              haptic="light"
              onPress={() => void handleAddTag()}
              style={[styles.addBtn, { backgroundColor: palette.accentSage }]}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontWeight: '700',
                  fontSize: scaled(13),
                  fontFamily,
                }}
              >
                + Tag
              </Text>
            </SpringPressable>
          </View>

          <View style={styles.tagGrid}>
            {tags.map((tag) => (
              <View
                key={tag.id}
                style={[
                  styles.tagChip,
                  {
                    backgroundColor: palette.bgSubtle,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: scaled(13),
                    fontFamily,
                    fontWeight: '600',
                    color: palette.textSecondary,
                  }}
                >
                  #{tag.name}
                </Text>
                <SpringPressable
                  haptic="medium"
                  scaleTo={0.85}
                  onPress={() => void removeTag(tag.id)}
                >
                  <Text
                    style={{
                      fontSize: scaled(14),
                      fontFamily,
                      color: palette.textMuted,
                    }}
                  >
                    ×
                  </Text>
                </SpringPressable>
              </View>
            ))}
          </View>
        </View>

        {/* Archived Activities Section */}
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <View style={styles.archiveHeader}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: palette.textPrimary,
                  fontSize: scaled(16),
                  fontFamily,
                  marginBottom: 0,
                },
              ]}
            >
              Archived Activities
            </Text>
            <View style={[styles.countPill, { backgroundColor: palette.bgSubtle }]}>
              <Text
                style={{
                  fontSize: scaled(12),
                  fontFamily,
                  fontWeight: '700',
                  color: palette.textSecondary,
                }}
              >
                {archivedActivities.length}
              </Text>
            </View>
          </View>

          <Text
            style={{
              fontSize: scaled(12.5),
              fontFamily,
              color: palette.textMuted,
              marginBottom: 8,
            }}
          >
            Archived items stay tucked away here with their alarms paused until you
            unarchive them.
          </Text>

          {archivedActivities.length === 0 ? (
            <View
              style={[
                styles.emptyArchiveBox,
                {
                  backgroundColor: palette.bgElevated,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: scaled(13),
                  fontFamily,
                  color: palette.textMuted,
                }}
              >
                No archived activities yet. Tap ⋮ → Archive on any card to move it here.
              </Text>
            </View>
          ) : (
            archivedActivities.map((act) => (
              <View
                key={act.id}
                style={[
                  styles.archivedRow,
                  {
                    backgroundColor: palette.bgElevated,
                    borderColor: palette.borderSubtle,
                  },
                ]}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text
                    style={{
                      fontSize: scaled(14.5),
                      fontFamily,
                      fontWeight: '700',
                      color: palette.textPrimary,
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
                    Due {formatDeadlineDisplay(act.deadline, timeFormat)}
                  </Text>
                </View>

                <SpringPressable
                  haptic="light"
                  scaleTo={0.94}
                  onPress={() => void toggleArchived(act.id)}
                  style={[
                    styles.unarchiveBtn,
                    {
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
                      color: palette.accentSage,
                    }}
                  >
                    Unarchive
                  </Text>
                </SpringPressable>

                <IosCardOverflowMenu
                  palette={palette}
                  isArchived
                  onEdit={() => onEdit?.(act)}
                  onArchiveToggle={() => void toggleArchived(act.id)}
                  onDelete={() => void removeActivity(act.id)}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, gap: 16 },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  heading: { fontWeight: '700', marginTop: 2 },
  sectionCard: { borderWidth: 1, borderRadius: 18, padding: 16 },
  sectionTitle: { fontWeight: '700', marginBottom: 10 },
  inlineRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addBtn: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    justifyContent: 'center',
    borderRadius: 10,
  },
  swatchRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  archiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  emptyArchiveBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  archivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1,
    marginTop: 8,
  },
  unarchiveBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
