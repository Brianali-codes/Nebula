import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

let enabled = true;

function canFire() {
  return enabled && Platform.OS !== 'web';
}

export const haptics = {
  setEnabled(next: boolean) {
    enabled = next;
  },
  isEnabled() {
    return enabled;
  },
  tick() {
    if (!canFire()) return;
    Haptics.selectionAsync().catch(() => {});
  },
  light() {
    if (!canFire()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  medium() {
    if (!canFire()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  heavy() {
    if (!canFire()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  },
  success() {
    if (!canFire()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  error() {
    if (!canFire()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
};