import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import * as Battery from 'expo-battery';

const PLUG_DEBOUNCE_MS = 1200;

function isPluggedIn(state: Battery.BatteryState): boolean {
  return (
    state === Battery.BatteryState.CHARGING ||
    state === Battery.BatteryState.FULL
  );
}

interface UseAutoChargeAodOptions {
  enabled: boolean;
  isZenOpen: boolean;
  onAutoOpen: () => void;
}

export function useAutoChargeAod({
  enabled,
  isZenOpen,
  onAutoOpen,
}: UseAutoChargeAodOptions) {
  const isZenOpenRef = useRef(isZenOpen);
  isZenOpenRef.current = isZenOpen;

  const onAutoOpenRef = useRef(onAutoOpen);
  onAutoOpenRef.current = onAutoOpen;

  const wasPluggedRef = useRef(false);
  const dismissedForCycleRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDebounce = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, []);

  /** Call when user manually closes Zen Mode so it stays closed until unplugged */
  const markDismissed = useCallback(() => {
    clearDebounce();
    if (wasPluggedRef.current) {
      dismissedForCycleRef.current = true;
    }
  }, [clearDebounce]);

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') {
      clearDebounce();
      dismissedForCycleRef.current = false;
      return;
    }

    let mounted = true;

    // Seed initial state so toggling the setting ON while already plugged in doesn't yank you out of Settings
    Battery.getBatteryStateAsync()
      .then((initial) => {
        if (!mounted) return;
        wasPluggedRef.current = isPluggedIn(initial);
      })
      .catch(() => {});

    const handleStateChange = (nextState: Battery.BatteryState) => {
      if (!mounted) return;
      const plugged = isPluggedIn(nextState);

      if (!plugged) {
        clearDebounce();
        wasPluggedRef.current = false;
        dismissedForCycleRef.current = false;
        return;
      }

      // Fresh plug-in transition
      if (!wasPluggedRef.current) {
        wasPluggedRef.current = true;

        if (
          dismissedForCycleRef.current ||
          isZenOpenRef.current ||
          AppState.currentState !== 'active'
        ) {
          return;
        }

        clearDebounce();
        debounceRef.current = setTimeout(() => {
          debounceRef.current = null;
          if (
            !mounted ||
            !wasPluggedRef.current ||
            dismissedForCycleRef.current ||
            isZenOpenRef.current ||
            AppState.currentState !== 'active'
          ) {
            return;
          }
          onAutoOpenRef.current();
        }, PLUG_DEBOUNCE_MS);
      }
    };

    let batterySub: { remove: () => void } | null = null;
    try {
      batterySub = Battery.addBatteryStateListener(({ batteryState }) => {
        handleStateChange(batteryState);
      });
    } catch {
      // Ignore if unsupported
    }

    const appSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState !== 'active') {
        clearDebounce();
      }
    });

    return () => {
      mounted = false;
      clearDebounce();
      batterySub?.remove();
      appSub.remove();
    };
  }, [enabled, clearDebounce]);

  return { markDismissed };
}