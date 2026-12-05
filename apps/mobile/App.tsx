import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Activity } from '@noteify/shared';
import {
  MobileNoteifyProvider,
  useMobileNoteify,
} from './src/context/MobileNoteifyProvider';
import { ActivityEditorSheet } from './src/screens/ActivityEditorSheet';
import { AuthSheet } from './src/screens/AuthSheet';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { OrganizeScreen } from './src/screens/OrganizeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { UpcomingScreen } from './src/screens/UpcomingScreen';

type MobileTab = 'upcoming' | 'calendar' | 'organize' | 'settings';

function MobileShell() {
  const { palette } = useMobileNoteify();

  const [tab, setTab] = useState<MobileTab>('upcoming');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Activity | null>(null);
  const [initialDateKey, setInitialDateKey] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const openCreate = (dateKey: string | null = null) => {
    setEditingItem(null);
    setInitialDateKey(dateKey);
    setEditorOpen(true);
  };

  const openEdit = (activity: Activity) => {
    setEditingItem(activity);
    setInitialDateKey(null);
    setEditorOpen(true);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bgCanvas }]}>
      <StatusBar style={palette.mode === 'dark' ? 'light' : 'dark'} />

      <View style={styles.body}>
        {tab === 'upcoming' && (
          <UpcomingScreen onEdit={openEdit} onAdd={() => openCreate(null)} />
        )}
        {tab === 'calendar' && (
          <CalendarScreen
            onEdit={openEdit}
            onAddForDate={(dateKey) => openCreate(dateKey)}
          />
        )}
        {tab === 'organize' && <OrganizeScreen />}
        {tab === 'settings' && <SettingsScreen onOpenAuth={() => setAuthOpen(true)} />}

        {/* Floating Quick-Add Action Button */}
        {(tab === 'upcoming' || tab === 'calendar') && (
          <Pressable
            accessibilityLabel="Add new activity"
            onPress={() => openCreate(null)}
            style={[styles.fab, { backgroundColor: palette.accentCoral }]}
          >
            <Text style={styles.fabText}>+</Text>
          </Pressable>
        )}
      </View>

      {/* Bottom Editorial Tab Bar */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: palette.bgSurface,
            borderTopColor: palette.borderSubtle,
          },
        ]}
      >
        {(
          [
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'calendar', label: 'Calendar' },
            { id: 'organize', label: 'Organize' },
            { id: 'settings', label: 'Settings' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setTab(item.id)}
              style={styles.tabItem}
            >
              <View
                style={[
                  styles.tabIndicator,
                  {
                    backgroundColor: active ? palette.accentCoral : 'transparent',
                  },
                ]}
              />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: active ? '700' : '500',
                  color: active ? palette.accentCoral : palette.textMuted,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ActivityEditorSheet
        visible={editorOpen}
        editingActivity={editingItem}
        initialDateKey={initialDateKey}
        onClose={() => setEditorOpen(false)}
      />

      <AuthSheet visible={authOpen} onClose={() => setAuthOpen(false)} />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileNoteifyProvider>
        <MobileShell />
      </MobileNoteifyProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#272522',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { color: '#FFFFFF', fontSize: 28, fontWeight: '600', lineHeight: 30 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingBottom: 6,
    paddingTop: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    gap: 4,
  },
  tabIndicator: {
    width: 22,
    height: 3,
    borderRadius: 2,
  },
});
