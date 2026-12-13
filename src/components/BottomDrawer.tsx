import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  DimensionValue,
  Easing,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CARD_SHADOW, SPACING, ThemePalette } from '../theme/tokens';

interface BottomDrawerProps {
  visible: boolean;
  onClose: () => void;
  palette: ThemePalette;
  maxHeight?: DimensionValue;
  children: React.ReactNode;
}

/**
 * Unified bottom-sheet drawer used across the entire app.
 * Includes dimmed backdrop, tap-outside-to-close, swipe-down-to-dismiss, drag handle,
 * exact iOS keyboard avoidance, and safe-area bottom padding.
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
  const dragY = useRef(new Animated.Value(0)).current;
  const sheetHeightRef = useRef(600);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    if (visible) {
      dragY.setValue(0);
    }
  }, [visible, dragY]);

  const dismissGracefully = () => {
    Animated.timing(dragY, {
      toValue: sheetHeightRef.current + 40,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onCloseRef.current();
    });
  };

  const snapBack = () => {
    Animated.spring(dragY, {
      toValue: 0,
      useNativeDriver: true,
      stiffness: 320,
      damping: 28,
      mass: 0.85,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) {
          dragY.setValue(g.dy);
        }
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 75 || g.vy > 0.65) {
          dismissGracefully();
        } else {
          snapBack();
        }
      },
      onPanResponderTerminate: () => {
        snapBack();
      },
    })
  ).current;

  const backdropOpacity = dragY.interpolate({
    inputRange: [0, 360],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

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
          styles.backdropWrap,
          Platform.OS === 'ios' ? { paddingBottom: keyboardPad } : null,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.backdropDim, { opacity: backdropOpacity }]}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          {...panResponder.panHandlers}
          onLayout={(e) => {
            sheetHeightRef.current = e.nativeEvent.layout.height;
          }}
          style={[
            styles.sheet,
            {
              maxHeight,
              backgroundColor: palette.bg,
              borderColor: palette.border,
              transform: [{ translateY: dragY }],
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
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdropWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropDim: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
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
    paddingTop: 12,
    paddingBottom: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
});
