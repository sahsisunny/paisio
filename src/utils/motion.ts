import { AccessibilityInfo, LayoutAnimation, Platform, UIManager } from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

let reduceMotionCached = false;
void AccessibilityInfo.isReduceMotionEnabled()
  .then((enabled) => {
    reduceMotionCached = enabled;
  })
  .catch(() => {});

/**
 * Triggers a smooth native layout transition for state/filter/view-mode changes,
 * automatically skipping if the user has Reduce Motion enabled.
 */
export function animateLayout(durationMs = 200): void {
  if (reduceMotionCached) return;
  try {
    LayoutAnimation.configureNext({
      duration: durationMs,
      create: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
      update: {
        type: LayoutAnimation.Types.easeInEaseOut,
      },
      delete: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
    });
  } catch {
    // Ignore on environments where LayoutAnimation is unavailable
  }
}

export function isReduceMotionPreferred(): boolean {
  return reduceMotionCached;
}
