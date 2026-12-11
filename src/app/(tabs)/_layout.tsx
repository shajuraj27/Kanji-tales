import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { fonts, useTheme } from '../../lib/theme';

function Glyph({ ch, color, focused }: { ch: string; color: any; focused: boolean }) {
  return (
    <Text style={{ fontFamily: fonts.brush, fontSize: focused ? 24 : 22, lineHeight: 30, color }}>{ch}</Text>
  );
}

export default function TabsLayout() {
  const p = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.shu,
        tabBarInactiveTintColor: p.muted,
        tabBarStyle: { backgroundColor: p.card, borderTopColor: p.line, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.4 },
        sceneStyle: { backgroundColor: p.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Stories', tabBarIcon: (o) => <Glyph ch="読" {...o} /> }} />
      <Tabs.Screen name="dojo" options={{ title: 'Dojo', tabBarIcon: (o) => <Glyph ch="道" {...o} /> }} />
      <Tabs.Screen name="kanji" options={{ title: 'Kanji', tabBarIcon: (o) => <Glyph ch="字" {...o} /> }} />
      <Tabs.Screen name="practice" options={{ title: 'Practice', tabBarIcon: (o) => <Glyph ch="練" {...o} /> }} />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: (o) => <Glyph ch="私" {...o} /> }} />
    </Tabs>
  );
}
