import React, { useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Activity } from '@noteify/shared';
import {
  MobileNoteifyProvider,
  useMobileNoteify,
} from './src/context/MobileNoteifyProvider';
import { SpringPressable } from './src/components/IosMotion';
import { ActivityEditorSheet } from './src/screens/ActivityEditorSheet';
import { AuthSheet } from './src/screens/AuthSheet';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { OrganizeScreen } from './src/screens/OrganizeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { UpcomingScreen } from './src/screens/UpcomingScreen';

type MobileTab = 'upcoming' | 'calendar' | 'organize' | 'settings';

const TABS: Array<{ id: MobileTab; label: string }> = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'organize', label: 'Organize' },
  { id: 'settings', label: 'Settings' },
];

/** Minimal crisp geometric tab icons rendered natively with zero icon-font dependencies. */
function TabIcon({ id, color }: { id: MobileTab; color: string }) {
  if (id === 'upcoming') {
    // Clock icon
    return (
      <View style={styles.iconBox}>
        <View
          style={{
            width: 17,
            height: 17,
            borderRadius: 9,
            borderWidth: 1.7,
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: 3,
              width: 1.6,
              height: 5,
              borderRadius: 1,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: 7,
              top: 7,
              width: 4.5,
              height: 1.6,
              borderRadius: 1,
              backgroundColor: color,
            }}
          />
        </View>
      </View>
    );
  }

  if (id === 'calendar') {
    // Calendar icon
    return (
      <View style={styles.iconBox}>
        <View style={{ width: 17, height: 17, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 4,
              width: 1.7,
              height: 3.5,
              borderRadius: 1,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              position: 'absolute',
              top: 0,
              right: 4,
              width: 1.7,
              height: 3.5,
              borderRadius: 1,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              width: 15.5,
              height: 14,
              borderRadius: 3.2,
              borderWidth: 1.7,
              borderColor: color,
              overflow: 'hidden',
            }}
          >
            <View style={{ height: 1.5, backgroundColor: color, marginTop: 3.2 }} />
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-evenly',
                marginTop: 2.2,
              }}
            >
              <View style={{ width: 2.4, height: 2.4, borderRadius: 1.2, backgroundColor: color }} />
              <View style={{ width: 2.4, height: 2.4, borderRadius: 1.2, backgroundColor: color }} />
            </View>
          </View>
        </View>
      </View>
    );
  }

  if (id === 'organize') {
    // Organize / list-categories icon
    return (
      <View style={[styles.iconBox, { justifyContent: 'center', gap: 3.2 }]}>
        {[0, 1, 2].map((row) => (
          <View key={row} style={{ flexDirection: 'row', alignItems: 'center', gap: 2.5 }}>
            <View style={{ width: 2.6, height: 2.6, borderRadius: 1.3, backgroundColor: color }} />
            <View
              style={{
                width: row === 1 ? 10 : 12,
                height: 1.8,
                borderRadius: 1,
                backgroundColor: color,
              }}
            />
          </View>
        ))}
      </View>
    );
  }

  // Settings sliders icon
  return (
    <View style={[styles.iconBox, { justifyContent: 'center', gap: 3.5 }]}>
      {[3, 10, 5].map((knobLeft, idx) => (
        <View
          key={idx}
          style={{
            width: 16,
            height: 4,
            justifyContent: 'center',
          }}
        >
          <View style={{ height: 1.6, borderRadius: 1, backgroundColor: color }} />
          <View
            style={{
              position: 'absolute',
              left: knobLeft,
              width: 4.5,
              height: 4.5,
              borderRadius: 2.5,
              backgroundColor: color,
            }}
          />
        </View>
      ))}
    </View>
  );
}

function MobileShell() {
  const { palette, fontFamily, scaled } = useMobileNoteify();

  const [tab, setTab] = useState<MobileTab>('upcoming');
  const [tabBarWidth, setTabBarWidth] = useState(0);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Activity | null>(null);
  const [initialDateKey, setInitialDateKey] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const prevTabIndex = useRef(0);
  const screenSlideX = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const indicatorIndex = useRef(new Animated.Value(0)).current;

  const handleSelectTab = (nextTab: MobileTab) => {
    const nextIdx = TABS.findIndex((t) => t.id === nextTab);
    if (nextIdx === prevTabIndex.current) return;

    const direction = nextIdx > prevTabIndex.current ? 1 : -1;
    prevTabIndex.current = nextIdx;
    setTab(nextTab);

    // 1. Directional slide + smooth crossfade (~220ms)
    screenSlideX.setValue(direction * 22);
    screenOpacity.setValue(0.28);
    Animated.parallel([
      Animated.timing(screenSlideX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(screenOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      // 2. Fluid iOS spring on sliding bottom tab indicator bar
      Animated.spring(indicatorIndex, {
        toValue: nextIdx,
        friction: 8,
        tension: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleTabBarLayout = (e: LayoutChangeEvent) => {
    setTabBarWidth(e.nativeEvent.layout.width);
  };

  const slotWidth = tabBarWidth > 0 ? tabBarWidth / TABS.length : 0;
  const indicatorWidth = 28;
  const indicatorTranslateX = indicatorIndex.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [0, 1, 2, 3].map(
      (i) => i * slotWidth + Math.max(0, (slotWidth - indicatorWidth) / 2)
    ),
  });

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
        <Animated.View
          style={{
            flex: 1,
            opacity: screenOpacity,
            transform: [{ translateX: screenSlideX }],
          }}
        >
          {tab === 'upcoming' && (
            <UpcomingScreen onEdit={openEdit} onAdd={() => openCreate(null)} />
          )}
          {tab === 'calendar' && (
            <CalendarScreen
              onEdit={openEdit}
              onAddForDate={(dateKey) => openCreate(dateKey)}
            />
          )}
          {tab === 'organize' && <OrganizeScreen onEdit={openEdit} />}
          {tab === 'settings' && (
            <SettingsScreen onOpenAuth={() => setAuthOpen(true)} />
          )}
        </Animated.View>

        {/* Floating iOS-Spring Quick-Add Action Button */}
        {(tab === 'upcoming' || tab === 'calendar') && (
          <View style={styles.fabContainer}>
            <SpringPressable
              accessibilityLabel="Add new activity"
              haptic="medium"
              scaleTo={0.9}
              onPress={() => openCreate(null)}
              style={[styles.fab, { backgroundColor: palette.accentCoral }]}
            >
              <Text style={[styles.fabText, fontFamily ? { fontFamily } : null]}>+</Text>
            </SpringPressable>
          </View>
        )}
      </View>

      {/* Bottom Editorial Tab Bar with Animated Sliding Indicator */}
      <View
        onLayout={handleTabBarLayout}
        style={[
          styles.tabBar,
          {
            backgroundColor: palette.bgSurface,
            borderTopColor: palette.borderSubtle,
          },
        ]}
      >
        {slotWidth > 0 && (
          <Animated.View
            style={[
              styles.slidingIndicator,
              {
                width: indicatorWidth,
                backgroundColor: palette.accentCoral,
                transform: [{ translateX: indicatorTranslateX }],
              },
            ]}
          />
        )}

        {TABS.map((item) => {
          const active = tab === item.id;
          const tabColor = active ? palette.accentCoral : palette.textMuted;
          return (
            <View key={item.id} style={styles.tabSlot}>
              <SpringPressable
                haptic="selection"
                scaleTo={0.91}
                onPress={() => handleSelectTab(item.id)}
                style={styles.tabItem}
              >
                <TabIcon id={item.id} color={tabColor} />
                <Text
                  style={{
                    fontSize: scaled(11.5),
                    fontFamily,
                    fontWeight: active ? '700' : '500',
                    color: tabColor,
                  }}
                >
                  {item.label}
                </Text>
              </SpringPressable>
            </View>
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
  body: { flex: 1, overflow: 'hidden' },
  iconBox: {
    width: 20,
    height: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabContainer: {
    position: 'absolute',
    right: 20,
    bottom: 20,
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#272522',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  fabText: { color: '#FFFFFF', fontSize: 28, fontWeight: '600', lineHeight: 30 },
  tabBar: {
    position: 'relative',
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
    paddingTop: 8,
  },
  slidingIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  tabSlot: {
    flex: 1,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 3,
  },
});
