import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  DimensionValue,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CARD_SHADOW, SPACING, ThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

interface BottomDrawerProps {
  visible: boolean;
  onClose: () => void;
  palette: ThemePalette;
  maxHeight?: DimensionValue;
  children: React.ReactNode;
}

/**
 * Unified bottom-sheet drawer used across the entire app.
 * Includes dimmed backdrop, tap-outside-to-close, drag handle, exact iOS keyboard avoidance, and safe-area bottom padding.
 */
export const BottomDrawer: React.FC<BottomDrawerProps> = ({
  visible,
  onClose,
  palette,
  maxHeight = '90%',
  children,
}) => {
  const insets = useSafeAreaInsets();
  const keyboardPad = useRef(new Animated.Value(0)).current;
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    if (!visible) {
      keyboardPad.setValue(0);
      setKeyboardVisible(false);
      return;
    }
    if (Platform.OS !== 'ios') return;

    const showSub = Keyboard.addListener('keyboardWillShow', (e) => {
      setKeyboardVisible(true);
      Animated.timing(keyboardPad, {
        toValue: e.endCoordinates.height,
        duration: e.duration > 0 ? e.duration : 250,
        useNativeDriver: false,
      }).start();
    });

    const hideSub = Keyboard.addListener('keyboardWillHide', (e) => {
      setKeyboardVisible(false);
      Animated.timing(keyboardPad, {
        toValue: 0,
        duration: e.duration > 0 ? e.duration : 220,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible, keyboardPad]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Animated.View
        style={[
          styles.backdrop,
          Platform.OS === 'ios' ? { paddingBottom: keyboardPad } : null,
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <GlassSurface
          palette={palette}
          variant="hero"
          style={[
            styles.sheet,
            {
              maxHeight,
              backgroundColor: Platform.OS === 'ios' ? undefined : palette.bg,
              borderColor: palette.border,
              paddingBottom: keyboardVisible
                ? SPACING.sm
                : Math.max(insets.bottom, SPACING.lg),
            },
          ]}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: palette.border }]} />
          </View>
          {children}
        </GlassSurface>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
});
