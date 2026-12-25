import React, { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart3,
  Compass,
  Home,
  Maximize2,
  Moon,
  Pause,
  Play,
  Settings,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useMixer } from '../context/MixerContext';
import { formatTime } from '../constants/mixerData';
import { useAutoChargeAod } from '../hooks/useAutoChargeAod';
import { useT } from '../i18n';
import { TactileFader } from './TactileFader';
import { ZenFocusModal } from './ZenFocusModal';
import { AppText } from './AppText';

const TabIcon = React.memo(function TabIcon({
  name,
  color,
}: {
  name: string;
  color: string;
}) {
  switch (name) {
    case 'Mixer':
      return <Home size={20} color={color} strokeWidth={2.2} />;
    case 'Scenes':
      return <Compass size={20} color={color} strokeWidth={2.1} />;
    case 'Focus':
      return <Timer size={20} color={color} strokeWidth={2.1} />;
    case 'Insights':
      return <BarChart3 size={20} color={color} strokeWidth={2.1} />;
    case 'Settings':
      return <Settings size={20} color={color} strokeWidth={2.1} />;
    default:
      return null;
  }
});

const CapsuleDock = React.memo(function CapsuleDock({
  routes,
  activeIndex,
  descriptors,
  navigation,
  dockBg,
  tabLabels,
}: {
  routes: BottomTabBarProps['state']['routes'];
  activeIndex: number;
  descriptors: BottomTabBarProps['descriptors'];
  navigation: BottomTabBarProps['navigation'];
  dockBg: string;
  tabLabels: Record<string, string>;
}) {
  return (
    <View style={[styles.capsuleDock, { backgroundColor: dockBg }]}>
      {routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label =
          tabLabels[route.name] ??
          (typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title ?? route.name);
        const isFocused = activeIndex === index;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={isFocused ? { selected: true } : {}}
            style={({ pressed }) => [
              styles.circleTab,
              isFocused && styles.circleTabActive,
              pressed && { transform: [{ scale: 0.92 }] },
            ]}
          >
            <TabIcon name={route.name} color={isFocused ? '#111113' : '#a1a1aa'} />
          </Pressable>
        );
      })}
    </View>
  );
});

export const BottomDockTabs = React.memo(function BottomDockTabs({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [zenOpen, setZenOpen] = useState(false);
  const { t, locale } = useT();

  const {
    isPlaying,
    masterVol,
    activeTracks,
    activePreset,
    dominantAccent,
    theme,
    prefs,
    sleepSecondsLeft,
    pomoRunning,
    pomoPhase,
    pomoSecondsLeft,
    togglePlay,
    setMasterVolume,
  } = useMixer();

  const tabLabels = useMemo<Record<string, string>>(
    () => ({
      Mixer: t('tabs.mixer'),
      Scenes: t('tabs.scenes'),
      Focus: t('tabs.focus'),
      Insights: t('tabs.insights'),
      Settings: t('tabs.settings'),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale]
  );

  const handleOpenZen = useCallback(() => {
    setZenOpen(true);
  }, []);

  const { markDismissed } = useAutoChargeAod({
    enabled: Boolean(prefs.autoAodOnCharge),
    isZenOpen: zenOpen,
    onAutoOpen: handleOpenZen,
  });

  const handleCloseZen = useCallback(() => {
    markDismissed();
    setZenOpen(false);
  }, [markDismissed]);

  const handleToggleMute = useCallback(() => {
    setMasterVolume(masterVol === 0 ? 0.85 : 0);
  }, [masterVol, setMasterVolume]);

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}
      >
        <View style={styles.stack}>
          {/* Slim Floating Mini-Player Pill */}
          <View
            style={[
              styles.miniPlayer,
              {
                backgroundColor: theme.dock,
                borderColor: isPlaying ? `${dominantAccent}44` : 'rgba(255,255,255,0.09)',
              },
            ]}
          >
            <Pressable
              onPress={togglePlay}
              style={({ pressed }) => [
                styles.miniPlayCircle,
                { backgroundColor: isPlaying ? '#ffffff' : dominantAccent },
                pressed && { transform: [{ scale: 0.92 }] },
              ]}
              accessibilityLabel={isPlaying ? t('dock.pauseMix') : t('dock.playMix')}
            >
              {isPlaying ? (
                <Pause size={15} color="#0D0D0F" fill="#0D0D0F" />
              ) : (
                <Play size={15} color="#0D0D0F" fill="#0D0D0F" style={{ marginLeft: 1.5 }} />
              )}
            </Pressable>

            <Pressable
              onPress={handleOpenZen}
              style={styles.miniInfo}
              accessibilityLabel={t('dock.openZen')}
            >
              <AppText
                variant="caption"
                weight="bold"
                color="#f4f4f5"
                style={styles.miniTitle}
                numberOfLines={1}
              >
                {activePreset
                  ? activePreset.name
                  : activeTracks.length === 1
                    ? t('dock.layerOne')
                    : t('dock.layerMany', { count: activeTracks.length })}
              </AppText>
              {(pomoRunning || sleepSecondsLeft !== null) && (
                <View style={[styles.timerTag, { backgroundColor: `${dominantAccent}22` }]}>
                  {pomoRunning ? (
                    <Timer size={10} color={dominantAccent} />
                  ) : (
                    <Moon size={10} color={dominantAccent} />
                  )}
                  <AppText
                    variant="numeric"
                    color={dominantAccent}
                    style={styles.timerTagText}
                  >
                    {pomoRunning
                      ? `${pomoPhase === 'break' ? `${t('dock.breakShort')} ` : ''}${formatTime(pomoSecondsLeft)}`
                      : formatTime(sleepSecondsLeft ?? 0)}
                  </AppText>
                </View>
              )}
            </Pressable>

            {/* Compact Master Volume */}
            <View style={styles.miniVolWrap}>
              <Pressable onPress={handleToggleMute} hitSlop={8}>
                {masterVol === 0 ? (
                  <VolumeX size={14} color="#64748b" />
                ) : (
                  <Volume2 size={14} color={dominantAccent} />
                )}
              </Pressable>
              <View style={styles.miniFaderBox}>
                <TactileFader
                  value={masterVol}
                  accent={dominantAccent}
                  height={18}
                  onChange={setMasterVolume}
                  accessibilityLabel={t('dock.masterVolume')}
                />
              </View>
            </View>

            <Pressable
              onPress={handleOpenZen}
              style={styles.zenExpandBtn}
              hitSlop={6}
              accessibilityLabel={t('dock.expandZen')}
            >
              <Maximize2 size={12} color="#a1a1aa" />
            </Pressable>
          </View>

          {/* Signature Floating Frosted Capsule Tab Bar */}
          <CapsuleDock
            routes={state.routes}
            activeIndex={state.index}
            descriptors={descriptors}
            navigation={navigation}
            dockBg={theme.dock}
            tabLabels={tabLabels}
          />
        </View>
      </View>

      {zenOpen && <ZenFocusModal visible onClose={handleCloseZen} />}
    </>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 6,
    alignItems: 'center',
  },
  stack: {
    width: '100%',
    maxWidth: 440,
    alignItems: 'center',
    gap: 10,
  },
  miniPlayer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 10,
    borderRadius: 999,
    borderWidth: 1,
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(20px)' } as object)
      : {}),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  miniPlayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  miniTitle: {
    flexShrink: 1,
  },
  timerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  timerTagText: {
    fontSize: 10,
  },
  miniVolWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: 96,
  },
  miniFaderBox: {
    flex: 1,
  },
  zenExpandBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(24px)' } as object)
      : {}),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.55,
    shadowRadius: 24,
    elevation: 16,
  },
  circleTab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleTabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
});