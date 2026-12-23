import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { getMobileSupabaseClient } from '../lib/supabase';
import { useKeyboardInset } from '../hooks/useKeyboardInset';

interface AuthSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AuthSheet({ visible, onClose }: AuthSheetProps) {
  const { state, palette, fontFamily, scaled } = useMobileNoteify();
  const keyboardHeight = useKeyboardInset();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const guestCount = state.activities.filter((a) => !a.deletedAt && !a.userId).length;

  const handleSubmit = async () => {
    setMessage(null);
    const supabase = getMobileSupabaseClient();
    if (!supabase) {
      setMessage(
        __DEV__
          ? 'Set EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env to connect cloud sync. Guest offline mode works immediately!'
          : 'Cloud sync is not enabled in this build yet. Your notes work 100% offline in Guest Mode.'
      );
      return;
    }

    if (!email.trim()) {
      setMessage('Please enter your email address.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setMessage('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setMessage('Account created! Check your email or continue if auto-confirmed.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        onClose();
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: palette.bgCanvas }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 40 + keyboardHeight },
          ]}
        >
          <View style={styles.header}>
            <Text
              style={{
                fontSize: scaled(18),
                fontFamily,
                fontWeight: '700',
                color: palette.textPrimary,
              }}
            >
              {mode === 'login' ? 'Sign in to Noteify' : 'Create Noteify Account'}
            </Text>
            <Pressable onPress={onClose}>
              <Text
                style={{
                  fontSize: scaled(14.5),
                  fontFamily,
                  color: palette.textSecondary,
                  fontWeight: '600',
                }}
              >
                Close
              </Text>
            </Pressable>
          </View>

          {guestCount > 0 && (
            <View style={[styles.notice, { backgroundColor: palette.accentSageSoft }]}>
              <Text
                style={{
                  color: palette.accentSage,
                  fontSize: scaled(13),
                  fontFamily,
                  fontWeight: '600',
                }}
              >
                {guestCount} offline {guestCount === 1 ? 'activity' : 'activities'} on this
                phone will merge automatically into your cloud desk.
              </Text>
            </View>
          )}

          {message && (
            <View style={[styles.notice, { backgroundColor: palette.accentCoralSoft }]}>
              <Text
                style={{
                  color: palette.accentCoral,
                  fontSize: scaled(13),
                  fontFamily,
                }}
              >
                {message}
              </Text>
            </View>
          )}

          <Text
            style={[
              styles.label,
              { color: palette.textPrimary, fontSize: scaled(13), fontFamily },
            ]}
          >
            Email
          </Text>
          <TextInput
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={palette.textMuted}
            value={email}
            onChangeText={setEmail}
            style={[
              styles.input,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                color: palette.textPrimary,
                fontSize: scaled(15),
                fontFamily,
              },
            ]}
          />

          <Text
            style={[
              styles.label,
              { color: palette.textPrimary, fontSize: scaled(13), fontFamily },
            ]}
          >
            Password
          </Text>
          <TextInput
            secureTextEntry
            placeholder="At least 8 characters"
            placeholderTextColor={palette.textMuted}
            value={password}
            onChangeText={setPassword}
            style={[
              styles.input,
              {
                backgroundColor: palette.bgSurface,
                borderColor: palette.borderSubtle,
                color: palette.textPrimary,
                fontSize: scaled(15),
                fontFamily,
              },
            ]}
          />

          <Pressable
            disabled={loading}
            onPress={() => void handleSubmit()}
            style={[styles.primaryBtn, { backgroundColor: palette.accentCoral }]}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontWeight: '700',
                fontSize: scaled(15),
                fontFamily,
              }}
            >
              {loading
                ? 'Connecting...'
                : mode === 'login'
                ? 'Sign in & Sync'
                : 'Create Account'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMode((m) => (m === 'login' ? 'signup' : 'login'))}
            style={{ marginTop: 14, alignItems: 'center' }}
          >
            <Text
              style={{
                color: palette.accentCoral,
                fontWeight: '600',
                fontSize: scaled(13.5),
                fontFamily,
              }}
            >
              {mode === 'login'
                ? 'Need an account? Sign up'
                : 'Already have an account? Sign in'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { padding: 22, paddingTop: 54 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  notice: { padding: 12, borderRadius: 12, marginBottom: 14 },
  label: { fontWeight: '700', marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  primaryBtn: {
    marginTop: 18,
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
  },
});
