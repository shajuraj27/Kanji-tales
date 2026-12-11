import { Alert, Platform, Pressable, Switch, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Button, Card, J, ProgressBar, Rule, Screen, Segmented, T } from '../../components/ui';
import { CHAPTERS } from '../../lib/data';
import { mastery } from '../../lib/srs';
import { useStore } from '../../lib/store';
import { fonts, useTheme } from '../../lib/theme';

const RANKS = [
  { xp: 0, ja: '見習い', en: 'Apprentice' },
  { xp: 800, ja: '筆持ち', en: 'Brush Bearer' },
  { xp: 2500, ja: '字守り', en: 'Kanji Keeper' },
  { xp: 6000, ja: '灯守', en: 'Lantern Warden' },
  { xp: 12000, ja: '字の師', en: 'Kanji Master' },
];

export default function MeScreen() {
  const p = useTheme();
  const { progress, settings, setSettings, resetAll } = useStore();
  const rankIdx = RANKS.reduce((a, r, i) => (progress.xp >= r.xp ? i : a), 0);
  const rank = RANKS[rankIdx];
  const nextRank = RANKS[rankIdx + 1];
  const done = (lvl: number) => CHAPTERS.filter((c) => c.level === lvl && progress.chapters[c.id]?.done).length;
  const total = (lvl: number) => CHAPTERS.filter((c) => c.level === lvl).length;
  const mastered = Object.values(progress.cards).filter((c) => mastery(c) === 'mastered').length;
  const written = Object.values(progress.written).reduce((a, b) => a + b, 0);

  const confirmReset = () => {
    if (Platform.OS === 'web') {
      if ((globalThis as any).confirm?.('Reset all progress? This cannot be undone.')) resetAll();
    } else {
      Alert.alert('Reset all progress?', 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: resetAll },
      ]);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: 18, gap: 4 }}>
        <T v="display">Your journey</T>
      </View>

      <Card style={{ marginTop: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <J brush size={34} color={p.shu} style={{ lineHeight: 44 }}>{rank.ja}</J>
          <View style={{ flex: 1 }}>
            <T v="h2">{rank.en}</T>
            <T v="caption">{progress.xp} XP{nextRank ? ` · ${nextRank.xp - progress.xp} to ${nextRank.en}` : ''}</T>
          </View>
        </View>
        {nextRank ? <ProgressBar value={(progress.xp - rank.xp) / (nextRank.xp - rank.xp)} color={p.gold} /> : null}
      </Card>

      {/* restoration map */}
      <Card style={{ marginTop: 14, padding: 0, overflow: 'hidden' }}>
        <TownMap n5={done(5) / total(5)} n4={done(4) / total(4)} n3={done(3) / total(3)} />
        <View style={{ padding: 14, gap: 2 }}>
          <T v="h2">Hoshimachi restored</T>
          <T v="caption">The town gains color as you finish chapters: houses (N5), lanterns (N4), and the Kanji King's mountain shrine (N3).</T>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Mini label="Streak" value={`${progress.streak.count} days`} />
        <Mini label="Mastered" value={String(mastered)} />
        <Mini label="Written" value={String(written)} />
      </View>

      <Rule style={{ marginTop: 26 }} />
      <T v="title" style={{ marginBottom: 12 }}>Settings</T>
      <View style={{ gap: 16 }}>
        <Setting label="Theme">
          <Segmented value={settings.theme} onChange={(v) => setSettings({ theme: v })} options={[{ value: 'paper', label: '紙 Paper' }, { value: 'night', label: '夜 Night' }]} />
        </Setting>
        <Setting label="Furigana in stories">
          <Segmented value={settings.furigana} onChange={(v) => setSettings({ furigana: v })} options={[{ value: 'all', label: 'All' }, { value: 'new', label: 'New only' }, { value: 'none', label: 'Off' }]} />
        </Setting>
        <Setting label="English translation">
          <Segmented value={settings.english} onChange={(v) => setSettings({ english: v })} options={[{ value: 'below', label: 'Show' }, { value: 'tap', label: 'Tap' }, { value: 'hidden', label: 'Hide' }]} />
        </Setting>
        <Setting label={`Text size · ${Math.round(settings.textScale * 100)}%`}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Button small kind="secondary" label="A−" onPress={() => setSettings({ textScale: Math.max(0.8, +(settings.textScale - 0.1).toFixed(2)) })} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <J size={21 * settings.textScale}>漢字の物語</J>
            </View>
            <Button small kind="secondary" label="A+" onPress={() => setSettings({ textScale: Math.min(1.5, +(settings.textScale + 0.1).toFixed(2)) })} />
          </View>
        </Setting>
        <Setting label={`Daily review goal · ${settings.dailyGoal}`}>
          <Segmented value={String(settings.dailyGoal) as any} onChange={(v: string) => setSettings({ dailyGoal: Number(v) })} options={[{ value: '10', label: '10' }, { value: '20', label: '20' }, { value: '40', label: '40' }, { value: '60', label: '60' }]} />
        </Setting>
        <Setting label="Speech speed">
          <Segmented value={String(settings.speechRate) as any} onChange={(v: string) => setSettings({ speechRate: Number(v) })} options={[{ value: '0.7', label: 'Slow' }, { value: '0.9', label: 'Normal' }, { value: '1.1', label: 'Fast' }]} />
        </Setting>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <T v="h2" style={{ fontSize: 16 }}>Unlock all chapters</T>
            <T v="caption">For learners who already know some kanji.</T>
          </View>
          <Switch value={settings.unlockAll} onValueChange={(v) => setSettings({ unlockAll: v })} trackColor={{ true: p.shu, false: p.line }} />
        </View>
      </View>

      <Rule style={{ marginTop: 26 }} />
      <T v="caption">
        Kanji data: KANJIDIC2 (EDRDG, CC BY-SA 4.0) via kanji-data. Stroke order: KanjiVG by Ulrich Apel (CC BY-SA 3.0). JLPT vocabulary: open-anki-jlpt-decks (based on Tanos lists). Dojo example sentences: Tanaka Corpus via Tatoeba (CC BY 2.0 FR). Fonts: Shippori Mincho, Klee One, EB Garamond, Cormorant Garamond (SIL OFL). Stories are original.
      </T>
      <Pressable onPress={confirmReset} style={{ marginTop: 18, alignSelf: 'flex-start' }}>
        <Text style={{ fontFamily: fonts.body, color: p.danger, fontSize: 14 }}>Reset all progress</Text>
      </Pressable>
    </Screen>
  );
}

function Setting({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{label}</T>
      {children}
    </View>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  const p = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: p.card, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: p.line }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 17, color: p.ink }}>{value}</Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: p.muted }}>{label}</Text>
    </View>
  );
}

/** A small ink-wash town that gains color with progress */
function TownMap({ n5, n4, n3 }: { n5: number; n4: number; n3: number }) {
  const p = useTheme();
  const grey = p.name === 'paper' ? '#CFC6B8' : '#4A443D';
  const sky = p.name === 'paper' ? '#EFE6D6' : '#211E1B';
  const houses = 10;
  const lanterns = 17;
  return (
    <Svg width="100%" height={170} viewBox="0 0 360 170" preserveAspectRatio="xMidYMid slice">
      <Rect x={0} y={0} width={360} height={170} fill={sky} />
      {/* mountain + shrine (N3) */}
      <Path d="M150 120 L245 30 L340 120 Z" fill={n3 > 0 ? p.ai : grey} opacity={0.25 + n3 * 0.5} />
      <Path d="M228 46 L245 30 L262 46 Z" fill="#fff" opacity={0.6} />
      <G opacity={n3 >= 1 ? 1 : 0.35 + n3 * 0.5}>
        <Rect x={236} y={52} width={18} height={12} fill={n3 > 0 ? p.shu : grey} />
        <Rect x={232} y={49} width={26} height={3} fill={n3 > 0 ? p.shu : grey} />
      </G>
      <Path d="M-10 130 L70 60 L150 130 Z" fill={n5 > 0 ? p.matcha : grey} opacity={0.35 + n5 * 0.4} />
      {/* moon */}
      <Circle cx={60} cy={30} r={12} fill={n5 > 0.2 ? p.gold : grey} opacity={0.8} />
      {/* river */}
      <Path d="M0 150 C 80 135, 160 165, 360 145 L360 170 L0 170 Z" fill={n5 > 0.1 ? p.ai : grey} opacity={0.45} />
      {/* houses (N5) */}
      {Array.from({ length: houses }).map((_, i) => {
        const lit = i < Math.round(n5 * houses);
        const x = 12 + i * 34;
        return (
          <G key={i}>
            <Rect x={x} y={118} width={22} height={16} fill={lit ? p.card : grey} stroke={lit ? p.ink : grey} strokeWidth={0.8} />
            <Path d={`M${x - 3} 119 L${x + 11} 108 L${x + 25} 119 Z`} fill={lit ? p.shu : grey} />
            <Rect x={x + 8} y={125} width={6} height={9} fill={lit ? p.gold : grey} opacity={lit ? 0.9 : 0.5} />
          </G>
        );
      })}
      {/* lanterns (N4) */}
      <Path d="M0 92 Q 180 112 360 92" stroke={grey} strokeWidth={0.8} fill="none" />
      {Array.from({ length: lanterns }).map((_, i) => {
        const lit = i < Math.round(n4 * lanterns);
        const x = 10 + i * 20.5;
        const y = 92 + Math.sin((i / (lanterns - 1)) * Math.PI) * 9;
        return <Rect key={i} x={x - 3.5} y={y} width={7} height={9} rx={3} fill={lit ? p.shu : grey} opacity={lit ? 0.95 : 0.6} />;
      })}
      <SvgText x={14} y={22} fontSize={13} fontFamily={fonts.mincho} fill={p.muted}>星町</SvgText>
    </Svg>
  );
}
