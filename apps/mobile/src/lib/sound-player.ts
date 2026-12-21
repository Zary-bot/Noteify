import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { UserPreferences } from '@noteify/shared';
import signatureChimeAsset from '../../assets/sounds/noteify_chime.wav';

let activePlayer: AudioPlayer | null = null;

/**
 * Plays Noteify's signature chime or a user-selected custom audio file using
 * `playsInSilentMode: true` so foreground reminders and Test Sound remain
 * audible even when the device ringer is muted or on vibrate.
 */
export async function playNotificationSound(
  preferences?: Pick<UserPreferences, 'notificationSound' | 'customSoundUri'>
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'duckOthers',
    });

    if (activePlayer) {
      try {
        activePlayer.pause();
        activePlayer.remove();
      } catch {
        // Ignore cleanup error
      }
      activePlayer = null;
    }

    const source =
      preferences?.notificationSound === 'custom' && preferences.customSoundUri
        ? preferences.customSoundUri
        : signatureChimeAsset;

    const player = createAudioPlayer(source);
    activePlayer = player;
    player.play();
  } catch {
    // Fallback gracefully if audio player cannot initialize
  }
}
