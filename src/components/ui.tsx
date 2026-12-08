import { router } from 'expo-router';
import { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts, useTheme } from '../lib/theme';

export const MAX_W = 760;

type TVariant = 'display' | 'title' | 'h2' | 'body' | 'small' | 'caption' | 'italic' | 'label';
export function T({
  v = 'body',
  color,
  style,
  center,
  ...rest
}: TextProps & { v?: TVariant; color?: string; center?: boolean }) {
  const p = useTheme();
  const base: Record<TVariant, TextStyle> = {
    display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: p.ink, letterSpacing: 0.3 },
    title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: p.ink },
    h2: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: p.ink },
    body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: p.inkSoft },
    small: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: p.inkSoft },
    caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: p.muted },
    italic: { fontFamily: fonts.bodyItalic, fontSize: 16, lineHeight: 23, color: p.muted },
    label: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16, color: p.muted, letterSpacing: 1.6, textTransform: 'uppercase' },
  };
  return <Text {...rest} style={[base[v], color ? { color } : null, center ? { textAlign: 'center' } : null, style]} />;
}

/** Japanese text */
export function J({
  size = 18,
  bold,
  brush,
  color,
  style,
  ...rest
}: TextProps & { size?: number; bold?: boolean; brush?: boolean; color?: string }) {
  const p = useTheme();
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: brush ? fonts.brush : bold ? fonts.minchoBold : fonts.mincho,
          fontSize: size,
          lineHeight: Math.round(size * 1.35),
          color: color || p.ink,
        },
        style,
      ]}
    />
  );
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom')[];
}) {
  const p = useTheme();
  const inner = (
    <View style={[{ width: '100%', maxWidth: MAX_W, alignSelf: 'center' }, padded && { paddingHorizontal: 20 }]}>{children}</View>
  );
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: p.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: padded ? 20 : 0 }}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const p = useTheme();
  const s = [
    {
      backgroundColor: p.card,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: p.line,
      padding: 16,
      ...shadow(p.name === 'paper' ? 0.06 : 0),
    },
    style,
  ];
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85, transform: [{ scale: 0.995 }] }]}>
        {children}
      </Pressable>
    );
  return <View style={s}>{children}</View>;
}

export const shadow = (o: number): ViewStyle =>
  o === 0
    ? {}
    : Platform.select({
        web: { boxShadow: `0 2px 10px rgba(60,40,20,${o})` } as ViewStyle,
        default: { shadowColor: '#3C2814', shadowOpacity: o * 1.5, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
      })!;

export function Button({
  label,
  onPress,
  kind = 'primary',
  small,
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  small?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useTheme();
  const bg = kind === 'primary' ? p.shu : kind === 'secondary' ? p.card : 'transparent';
  const fg = kind === 'primary' ? p.onAccent : p.ink;
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          paddingVertical: small ? 8 : 13,
          paddingHorizontal: small ? 14 : 22,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          borderWidth: kind === 'secondary' ? 1 : 0,
          borderColor: p.line,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {icon ? <J size={small ? 15 : 17} color={fg}>{icon}</J> : null}
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: small ? 14 : 16, color: fg, letterSpacing: 0.3 }}>{label}</Text>
    </Pressable>
  );
}

/** A red hanko-style seal stamp */
export function Seal({ text, size = 44, color }: { text: string; size?: number; color?: string }) {
  const p = useTheme();
  const c = color || p.shu;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.18,
        borderWidth: Math.max(1.5, size * 0.05),
        borderColor: c,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: '-4deg' }],
      }}
    >
      <J brush size={size * 0.56} color={c} style={{ lineHeight: size * 0.7 }}>
        {text}
      </J>
    </View>
  );
}

export function Pill({ text, color, bg, style }: { text: string; color?: string; bg?: string; style?: StyleProp<ViewStyle> }) {
  const p = useTheme();
  return (
    <View style={[{ backgroundColor: bg || p.bgAlt, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }, style]}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: color || p.inkSoft, letterSpacing: 0.4 }}>{text}</Text>
    </View>
  );
}

/** Thin brush-like divider */
export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  const p = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 18 }, style]}>
      <View style={{ flex: 1, height: 1, backgroundColor: p.line }} />
      <View style={{ width: 6, height: 6, transform: [{ rotate: '45deg' }], backgroundColor: p.gold }} />
      <View style={{ flex: 1, height: 1, backgroundColor: p.line }} />
    </View>
  );
}

export function TopBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const p = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 8, minHeight: 52 }}>
      <Pressable
        hitSlop={12}
        onPress={onBack || (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: p.card, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line }}
      >
        <Text style={{ fontSize: 20, color: p.ink, marginTop: -2 }}>‹</Text>
      </Pressable>
      <View style={{ flex: 1 }}>{title ? <T v="h2" numberOfLines={1}>{title}</T> : null}</View>
      {right}
    </View>
  );
}

export function ProgressBar({ value, color, height = 6 }: { value: number; color?: string; height?: number }) {
  const p = useTheme();
  return (
    <View style={{ height, borderRadius: height, backgroundColor: p.bgAlt, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, backgroundColor: color || p.shu, borderRadius: height }} />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const p = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: p.bgAlt, borderRadius: 999, padding: 3 }}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          style={{ flex: 1, paddingVertical: 7, borderRadius: 999, alignItems: 'center', backgroundColor: value === o.value ? p.card : 'transparent', ...(value === o.value ? shadow(0.08) : {}) }}
        >
          <Text style={{ fontFamily: value === o.value ? fonts.bodyBold : fonts.body, fontSize: 14, color: value === o.value ? p.ink : p.muted }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
