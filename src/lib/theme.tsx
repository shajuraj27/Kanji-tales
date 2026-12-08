import { createContext, useContext } from 'react';

export type Palette = {
  name: 'paper' | 'night';
  bg: string;
  bgAlt: string;
  card: string;
  ink: string;
  inkSoft: string;
  muted: string;
  line: string;
  shu: string; // vermilion accent
  shuSoft: string;
  ai: string; // indigo: on'yomi
  aiSoft: string;
  matcha: string; // green: kun'yomi
  matchaSoft: string;
  gold: string;
  goldSoft: string;
  danger: string;
  overlay: string;
  onAccent: string; // text on accent-colored backgrounds
};

export const paper: Palette = {
  name: 'paper',
  bg: '#F3ECDF',
  bgAlt: '#EBE2D2',
  card: '#FBF7EF',
  ink: '#2A2420',
  inkSoft: '#4D433B',
  muted: '#8A7D70',
  line: '#DDD0BC',
  shu: '#B2402E',
  shuSoft: '#F2DED6',
  ai: '#2E4C6D',
  aiSoft: '#DCE4EC',
  matcha: '#55703F',
  matchaSoft: '#E1E8D6',
  gold: '#A9864E',
  goldSoft: '#F1E6D0',
  danger: '#A83226',
  overlay: 'rgba(42,36,32,0.38)',
  onAccent: '#FFF8F0',
};

export const night: Palette = {
  name: 'night',
  bg: '#1C1916',
  bgAlt: '#23201C',
  card: '#2A2622',
  ink: '#ECE3D4',
  inkSoft: '#D2C6B4',
  muted: '#978A7B',
  line: '#3D3731',
  shu: '#E06B55',
  shuSoft: '#43281F',
  ai: '#8FB0D2',
  aiSoft: '#25313D',
  matcha: '#A2BD84',
  matchaSoft: '#2A3324',
  gold: '#D2B07A',
  goldSoft: '#3A3123',
  danger: '#E2715F',
  overlay: 'rgba(0,0,0,0.55)',
  onAccent: '#1C1916',
};

export const fonts = {
  // Japanese
  mincho: 'ShipporiMincho-Regular',
  minchoBold: 'ShipporiMincho-SemiBold',
  brush: 'KleeOne-Regular', // textbook handwriting: shows correct stroke shapes
  // Latin
  display: 'CormorantGaramond_600SemiBold',
  body: 'EBGaramond_400Regular',
  bodyItalic: 'EBGaramond_400Regular_Italic',
  bodyBold: 'EBGaramond_600SemiBold',
};

export const ThemeContext = createContext<Palette>(paper);
export const useTheme = () => useContext(ThemeContext);

export const levelColor = (p: Palette, level: number) =>
  level === 5 ? p.matcha : level === 4 ? p.ai : p.shu;
