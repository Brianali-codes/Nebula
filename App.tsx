import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBar, View } from 'react-native';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
} from '@expo-google-fonts/montserrat';
import { FONTS } from './src/constants/mixerData';
import { MixerProvider, useMixer } from './src/context/MixerContext';
import { BottomDockTabs } from './src/components/BottomDockTabs';
import { AnimatedSplash } from './src/components/AnimatedSplash';
import { UpdatePromptModal } from './src/components/UpdatePromptModal';
import { MixerScreen } from './src/screens/MixerScreen';
import { ScenesScreen } from './src/screens/ScenesScreen';
import { FocusScreen } from './src/screens/FocusScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';

SplashScreen.preventAutoHideAsync();

const Tab = createBottomTabNavigator();
const TAB_SCREEN_OPTIONS = { headerShown: false, freezeOnBlur: true };

function RootNavigator() {
  const { theme, prefs, isHydrated } = useMixer();
  const [splashDone, setSplashDone] = useState(false);

  const navTheme = useMemo(
    () => ({
      ...DarkTheme,
      colors: {
        ...DarkTheme.colors,
        background: theme.bg,
        card: theme.card,
        primary: theme.accent,
        border: 'rgba(255,255,255,0.08)',
      },
      fonts: {
        regular: { fontFamily: FONTS.regular, fontWeight: '400' as const },
        medium: { fontFamily: FONTS.medium, fontWeight: '500' as const },
        bold: { fontFamily: FONTS.bold, fontWeight: '700' as const },
        heavy: { fontFamily: FONTS.extraBold, fontWeight: '800' as const },
      },
    }),
    [theme.bg, theme.card, theme.accent]
  );

  const renderTabBar = useCallback(
    (props: BottomTabBarProps) => <BottomDockTabs {...props} />,
    []
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar barStyle="light-content" />

      {isHydrated &&
        (!prefs.hasOnboarded ? (
          <OnboardingScreen />
        ) : (
          <NavigationContainer theme={navTheme}>
            <Tab.Navigator
              screenOptions={TAB_SCREEN_OPTIONS}
              tabBar={renderTabBar}
            >
              <Tab.Screen name="Mixer" component={MixerScreen} />
              <Tab.Screen name="Scenes" component={ScenesScreen} />
              <Tab.Screen name="Focus" component={FocusScreen} />
              <Tab.Screen name="Insights" component={InsightsScreen} />
              <Tab.Screen name="Settings" component={SettingsScreen} />
            </Tab.Navigator>
          </NavigationContainer>
        ))}

      {splashDone && <UpdatePromptModal />}

      {!splashDone && (
        <AnimatedSplash
          ready={isHydrated}
          bg={theme.bg}
          card={theme.card}
          accent={theme.accent}
          onFinish={() => setSplashDone(true)}
        />
      )}
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <MixerProvider>
        <RootNavigator />
      </MixerProvider>
    </SafeAreaProvider>
  );
}