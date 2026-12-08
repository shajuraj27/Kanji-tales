import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../lib/store';
import { night, paper, ThemeContext } from '../lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Themed() {
  const { settings, ready } = useStore();
  const palette = settings.theme === 'night' ? night : paper;
  const [loaded, error] = useFonts({
    'ShipporiMincho-Regular': require('../../assets/fonts/ShipporiMincho-Regular.ttf'),
    'ShipporiMincho-SemiBold': require('../../assets/fonts/ShipporiMincho-SemiBold.ttf'),
    'KleeOne-Regular': require('../../assets/fonts/KleeOne-Regular.ttf'),
    CormorantGaramond_600SemiBold: require('../../assets/fonts/CormorantGaramond_600SemiBold.ttf'),
    EBGaramond_400Regular: require('../../assets/fonts/EBGaramond_400Regular.ttf'),
    EBGaramond_400Regular_Italic: require('../../assets/fonts/EBGaramond_400Regular_Italic.ttf'),
    EBGaramond_600SemiBold: require('../../assets/fonts/EBGaramond_600SemiBold.ttf'),
  });
  const show = (loaded || !!error) && ready;
  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);
  if (!show) return <View style={{ flex: 1, backgroundColor: palette.bg }} />;
  return (
    <ThemeContext.Provider value={palette}>
      <StatusBar style={palette.name === 'night' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg }, animation: 'slide_from_right' }} />
    </ThemeContext.Provider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Themed />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
