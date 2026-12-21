import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Tracks the active software keyboard height so ScrollViews inside sheets and
 * screens can add dynamic bottom padding and keep focused inputs + actions
 * comfortably above the keyboard on both Android and iOS.
 */
export function useKeyboardInset(): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    // Also listen to keyboardDidShow / keyboardDidHide on iOS as fallback
    const onDidShow =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardDidShow', (event) => {
            setKeyboardHeight(event.endCoordinates?.height ?? 0);
          })
        : null;
    const onDidHide =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardDidHide', () => {
            setKeyboardHeight(0);
          })
        : null;

    return () => {
      onShow.remove();
      onHide.remove();
      onDidShow?.remove();
      onDidHide?.remove();
    };
  }, []);

  return keyboardHeight;
}
