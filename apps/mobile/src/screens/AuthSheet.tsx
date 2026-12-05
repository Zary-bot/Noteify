import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { getMobileSupabaseClient } from '../lib/supabase';

interface AuthSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AuthSheet({ visible, onClose }: AuthSheetProps) {
  const { state, palette } = useMobileNoteify();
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
        'Set EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env to connect cloud sync. Guest offline mode works immediately!'
      );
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
      <View style={[styles.root, { backgroundColor: palette.bgCanvas }]}>
        <View style={styles.header}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: palette.textPrimary }}>
            {mode === 'login' ? 'Sign in to Noteify' : 'Create Noteify Account'}
          </Text>
          <Pressable onPress={onClose}>
            <Text style={{ color: palette.textSecondary, fontWeight: '600' }}>Close</Text>
          </Pressable>
        </View>

        {guestCount > 0 && (
          <View style={[styles.notice, { backgroundColor: palette.accentSageSoft }]}>
            <Text style={{ color: palette.accentSage, fontSize: 13, fontWeight: '600' }}>
              {guestCount} offline {guestCount === 1 ? 'activity' : 'activities'} on this
              phone will merge automatically into your cloud desk.
            </Text>
          </View>
        )}

        {message && (
          <View style={[styles.notice, { backgroundColor: palette.accentCoralSoft }]}>
            <Text style={{ color: palette.accentCoral, fontSize: 13 }}>{message}</Text>
          </View>
        )}

        <Text style={[styles.label, { color: palette.textPrimary }]}>Email</Text>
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
            },
          ]}
        />

        <Text style={[styles.label, { color: palette.textPrimary }]}>Password</Text>
        <TextInput
          secureTextEntry
          placeholder="At least 6 characters"
          placeholderTextColor={palette.textMuted}
          value={password}
          onChangeText={setPassword}
          style={[
            styles.input,
            {
              backgroundColor: palette.bgSurface,
              borderColor: palette.borderSubtle,
              color: palette.textPrimary,
            },
          ]}
        />

        <Pressable
          disabled={loading}
          onPress={() => void handleSubmit()}
          style={[styles.primaryBtn, { backgroundColor: palette.accentCoral }]}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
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
          <Text style={{ color: palette.accentCoral, fontWeight: '600', fontSize: 13.5 }}>
            {mode === 'login'
              ? 'Need an account? Sign up'
              : 'Already have an account? Sign in'}
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 22, paddingTop: 54 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  notice: { padding: 12, borderRadius: 12, marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
  },
  primaryBtn: {
    marginTop: 18,
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
  },
});
