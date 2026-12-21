import { Platform } from 'react-native';
import * as Brightness from 'expo-brightness';

let baselineBrightness: number | null = null;
let isOverridden = false;

/**
 * Maps Zen Mode's dimLevel (Soft: 0.44, Balanced: 0.64, Bright: 0.86)
 * to a real hardware screen brightness floor [0.03 .. 0.28].
 */
export function mapDimLevelToHardwareBrightness(dimLevel: number): number {
  const clamped = Math.max(0.28, Math.min(0.92, dimLevel));
  if (clamped <= 0.5) {
    return 0.04; // Soft — true dark-room bedside dim
  }
  if (clamped <= 0.72) {
    return 0.1; // Balanced
  }
  return 0.24; // Bright — clear desk stand readability
}

/** Captures the user's pre-AOD brightness once per Zen Mode session */
export async function captureBaselineBrightness(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (baselineBrightness !== null) return;

  try {
    const current = await Brightness.getBrightnessAsync();
    if (typeof current === 'number' && !Number.isNaN(current) && current >= 0 && current <= 1) {
      baselineBrightness = current;
    }
  } catch {
    // Ignore on unsupported devices
  }
}

/** Applies hardware screen dimming for the active AOD dim preset */
export async function applyAodHardwareDim(dimLevel: number): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    await captureBaselineBrightness();
    const target = mapDimLevelToHardwareBrightness(dimLevel);
    await Brightness.setBrightnessAsync(target);
    isOverridden = true;
  } catch {
    // Safe fallback: opacity dimming in ZenFocusModal still works
  }
}

/**
 * Restores normal screen brightness.
 * Pass `clearBaseline = true` when closing/unmounting Zen Mode.
 */
export async function restoreAodBrightness(clearBaseline = false): Promise<void> {
  if (Platform.OS === 'web') return;

  const shouldRestore = isOverridden;
  const saved = baselineBrightness;

  if (clearBaseline) {
    baselineBrightness = null;
  }

  if (!shouldRestore) return;
  isOverridden = false;

  try {
    if (Platform.OS === 'android') {
      // Resets activity window to BRIGHTNESS_OVERRIDE_NONE so Adaptive Brightness resumes
      await Brightness.restoreSystemBrightnessAsync();
      return;
    }
    if (saved !== null) {
      await Brightness.setBrightnessAsync(saved);
    }
  } catch {
    // Fallback if restoreSystemBrightnessAsync is unavailable
    if (saved !== null) {
      try {
        await Brightness.setBrightnessAsync(saved);
      } catch {}
    }
  }
}