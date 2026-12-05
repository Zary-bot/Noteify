import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CATEGORY_SWATCHES } from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';

export function OrganizeScreen() {
  const { state, palette, saveCategory, removeCategory, saveTag, removeTag } =
    useMobileNoteify();

  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState<string>(CATEGORY_SWATCHES[0]);
  const [tagName, setTagName] = useState('');

  const categories = state.categories.filter((c) => !c.deletedAt);
  const tags = state.tags.filter((t) => !t.deletedAt);
  const activeActivities = state.activities.filter((a) => !a.deletedAt && !a.completed);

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
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.eyebrow, { color: palette.accentCoral }]}>STRUCTURE</Text>
      <Text style={[styles.heading, { color: palette.textPrimary }]}>
        Categories & Tags
      </Text>

      {/* Categories Section */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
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
              },
            ]}
          />
          <Pressable
            onPress={() => void handleAddCategory()}
            style={[styles.addBtn, { backgroundColor: palette.accentCoral }]}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Add</Text>
          </Pressable>
        </View>

        <View style={styles.swatchRow}>
          {CATEGORY_SWATCHES.map((swatch) => (
            <Pressable
              key={swatch}
              onPress={() => setCatColor(swatch)}
              style={[
                styles.swatch,
                {
                  backgroundColor: swatch,
                  borderColor:
                    catColor === swatch ? palette.textPrimary : 'transparent',
                },
              ]}
            />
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
                <Text style={{ fontWeight: '600', color: palette.textPrimary }}>
                  {cat.name}
                </Text>
                <Text style={{ fontSize: 12, color: palette.textMuted }}>
                  ({count})
                </Text>
              </View>
              <Pressable onPress={() => void removeCategory(cat.id)}>
                <Text style={{ fontSize: 12, color: palette.danger, fontWeight: '600' }}>
                  Remove
                </Text>
              </Pressable>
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
        <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Tags</Text>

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
              },
            ]}
          />
          <Pressable
            onPress={() => void handleAddTag()}
            style={[styles.addBtn, { backgroundColor: palette.accentSage }]}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
              + Tag
            </Text>
          </Pressable>
        </View>

        <View style={styles.tagGrid}>
          {tags.map((tag) => (
            <Pressable
              key={tag.id}
              onLongPress={() => void removeTag(tag.id)}
              style={[
                styles.tagChip,
                {
                  backgroundColor: palette.bgSubtle,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: palette.textSecondary }}>
                #{tag.name}
              </Text>
              <Pressable onPress={() => void removeTag(tag.id)}>
                <Text style={{ fontSize: 13, color: palette.textMuted }}>×</Text>
              </Pressable>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 100, gap: 16 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  heading: { fontSize: 28, fontWeight: '700', marginTop: 2 },
  sectionCard: { borderWidth: 1, borderRadius: 18, padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  inlineRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  addBtn: {
    paddingHorizontal: 14,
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
    borderTopWidth: 1,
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
});
