import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import type { NoteifyPalette } from '@noteify/shared';

export type HapticKind = 'selection' | 'light' | 'medium' | 'success' | 'error' | 'none';

export function triggerHaptic(kind: HapticKind = 'light'): void {
  if (Platform.OS === 'web' || kind === 'none') return;
  try {
    if (kind === 'selection') {
      void Haptics.selectionAsync();
    } else if (kind === 'light') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (kind === 'medium') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (kind === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (kind === 'error') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  } catch {
    // Ignore on unsupported simulators/devices
  }
}

/**
 * Reusable horizontal shake animation + error haptic for missing required form
 * inputs. Attach `shakeStyle` to an `<Animated.View>` and call `triggerShake()`.
 */
export function useShakeAnimation() {
  const translateX = useRef(new Animated.Value(0)).current;

  const triggerShake = () => {
    triggerHaptic('error');
    translateX.stopAnimation();
    translateX.setValue(0);
    Animated.sequence([
      Animated.timing(translateX, {
        toValue: -11,
        duration: 48,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 11,
        duration: 56,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: -8,
        duration: 54,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 7,
        duration: 50,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: -4,
        duration: 45,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 0,
        duration: 45,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  };

  return {
    translateX,
    shakeStyle: { transform: [{ translateX }] },
    triggerShake,
  };
}

interface SpringPressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  haptic?: HapticKind;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * iOS-style tactile button wrapper with native-driver spring compression,
 * gentle opacity dip, and Taptic Engine feedback.
 */
export function SpringPressable({
  children,
  onPress,
  disabled = false,
  scaleTo = 0.955,
  haptic = 'light',
  style,
  accessibilityLabel,
}: SpringPressableProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: scaleTo,
        speed: 32,
        bounciness: 4,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0.84,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 260,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePress = () => {
    if (disabled) return;
    triggerHaptic(haptic);
    onPress?.();
  };

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

interface IosCardOverflowMenuProps {
  palette: NoteifyPalette;
  isArchived?: boolean;
  onEdit: () => void;
  onArchiveToggle: () => void;
  onDelete: () => void;
}

/**
 * Top-right triple-dot (`⋮`) button that pops out an iOS-inspired floating
 * context menu anchored to the card corner with spring scale + fade.
 */
export function IosCardOverflowMenu({
  palette,
  isArchived = false,
  onEdit,
  onArchiveToggle,
  onDelete,
}: IosCardOverflowMenuProps) {
  const anchorRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const [open, setOpen] = useState(false);
  const [anchorPos, setAnchorPos] = useState({ top: 120, right: 24 });

  const popScale = useRef(new Animated.Value(0.84)).current;
  const popOpacity = useRef(new Animated.Value(0)).current;

  const openMenu = () => {
    triggerHaptic('selection');
    if (anchorRef.current) {
      anchorRef.current.measureInWindow((x, y, width, height) => {
        const screenW = Dimensions.get('window').width;
        const screenH = Dimensions.get('window').height;
        const computedRight = Math.max(16, screenW - (x + width));
        const menuEstimatedHeight = 148;
        const computedTop =
          y + height + menuEstimatedHeight > screenH - 32
            ? Math.max(48, y - menuEstimatedHeight - 6)
            : y + height + 6;
        setAnchorPos({ top: computedTop, right: computedRight });
        setOpen(true);
      });
    } else {
      setOpen(true);
    }
  };

  useEffect(() => {
    if (open) {
      popScale.setValue(0.84);
      popOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(popScale, {
          toValue: 1,
          friction: 7,
          tension: 290,
          useNativeDriver: true,
        }),
        Animated.timing(popOpacity, {
          toValue: 1,
          duration: 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [open, popScale, popOpacity]);

  const closeAndRun = (haptic: HapticKind, fn: () => void) => {
    triggerHaptic(haptic);
    setOpen(false);
    setTimeout(fn, 60);
  };

  return (
    <>
      <View ref={anchorRef} collapsable={false}>
        <SpringPressable
          accessibilityLabel="More options"
          scaleTo={0.88}
          haptic="none"
          onPress={openMenu}
          style={[
            styles.tripleDotBtn,
            { backgroundColor: palette.bgSubtle },
          ]}
        >
          <Text style={[styles.tripleDotGlyph, { color: palette.textSecondary }]}>
            ⋮
          </Text>
        </SpringPressable>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Animated.View
            style={[
              styles.menuPopover,
              {
                top: anchorPos.top,
                right: anchorPos.right,
                backgroundColor: palette.bgElevated,
                borderColor: palette.borderSubtle,
                opacity: popOpacity,
                transform: [{ scale: popScale }],
              },
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.menuRow,
                pressed && { backgroundColor: palette.bgSubtle },
              ]}
              onPress={() => closeAndRun('light', onEdit)}
            >
              <Text style={[styles.menuLabel, { color: palette.textPrimary }]}>
                Edit
              </Text>
              <Text style={[styles.menuIcon, { color: palette.textMuted }]}>✎</Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

            <Pressable
              style={({ pressed }) => [
                styles.menuRow,
                pressed && { backgroundColor: palette.bgSubtle },
              ]}
              onPress={() => closeAndRun('medium', onArchiveToggle)}
            >
              <Text style={[styles.menuLabel, { color: palette.textPrimary }]}>
                {isArchived ? 'Unarchive' : 'Archive'}
              </Text>
              <Text style={[styles.menuIcon, { color: palette.textMuted }]}>
                {isArchived ? '↩' : '▣'}
              </Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: palette.borderSubtle }]} />

            <Pressable
              style={({ pressed }) => [
                styles.menuRow,
                pressed && { backgroundColor: palette.dangerSoft },
              ]}
              onPress={() => closeAndRun('medium', onDelete)}
            >
              <Text style={[styles.menuLabel, { color: palette.danger }]}>
                Delete
              </Text>
              <Text style={[styles.menuIcon, { color: palette.danger }]}>✕</Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tripleDotBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripleDotGlyph: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  menuPopover: {
    position: 'absolute',
    width: 186,
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  menuLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  menuIcon: {
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
});
