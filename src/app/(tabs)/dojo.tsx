import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dojoLevelColor, Stars } from '../../components/dojo/DojoBits';
import { Button, Card, J, Pill, ProgressBar, Rule, Screen, Seal, Segmented, T } from '../../components/ui';
import {
  bossUnlocked,
  DLEVELS,
  DSection,
  DSTAGES,
  getStage,
  LEVEL_INFO,
  nextInLevel,
  rankOf,
  sectionCleared,
  sectionsOf,
  stageDone,
  stageUnlocked,
} from '../../lib/dojo';
import { DojoProgress, useStore } from '../../lib/store';
import { fonts, useTheme } from '../../lib/theme';

export default function DojoScreen() {
  const p = useTheme();
  const { progress, settings, dojoDue } = useStore();
  const d = progress.dojo;
  const due = dojoDue().length;
  const { rank, next } = rankOf(d.xp);

  // open the level the learner was last working in
  const lastLevel = useMemo(() => {
    let best = { at: 0, l: 5 };
    for (const [id, s] of Object.entries(d.stages)) if (s.at > best.at) best = { at: s.at, l: getStage(Number(id))?.l || 5 };
    return best.l;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [level, setLevel] = useState(lastLevel);
  const levelStages = DSTAGES.filter((s) => s.l === level);
  const doneInLevel = levelStages.filter((s) => stageDone(d, s.id)).length;
  const cont = nextInLevel(d, level, settings.unlockAll);
  const sections = sectionsOf(level);
  const currentSec = cont?.stage?.sec ?? cont?.bossOf?.id ?? sections[sections.length - 1]?.id;
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const learned = Object.keys(d.cards).length;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 18, paddingBottom: 6 }}>
        <Seal text="道" size={48} color={p.ink} />
        <View style={{ flex: 1 }}>
          <T v="display">Dojo</T>
          <J size={14} color={p.muted}>道場 · words &amp; kanji, N5 to N1</J>
        </View>
      </View>

      <Card style={{ marginTop: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={[styles.belt, { backgroundColor: rank.belt, borderColor: p.line }]} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <J brush size={24} color={p.ink}>{rank.ja}</J>
              <T v="h2">{rank.en}</T>
            </View>
            <T v="caption">{d.xp} XP{next ? ` · ${next.xp - d.xp} to ${next.ja}` : ''}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 17, color: p.ink }}>{learned}</Text>
            <T v="caption">learned</T>
          </View>
        </View>
        {next ? <ProgressBar value={(d.xp - rank.xp) / (next.xp - rank.xp)} color={p.gold} /> : null}
      </Card>

      <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 14 }} onPress={() => router.push('/dojo/review')}>
        <Seal text="稽" size={40} color={due ? p.shu : p.muted} />
        <View style={{ flex: 1 }}>
          <T v="h2">{due ? `Daily training · ${due} due` : 'Daily training'}</T>
          <T v="caption">{due ? 'Spaced repetition: review just before you forget.' : learned ? 'All caught up. Come back later.' : 'Clear a stage to start your deck.'}</T>
        </View>
        <Text style={{ color: p.muted, fontSize: 22 }}>›</Text>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <ArcadeCard glyph="速" title="Time attack" sub={d.best.time ? `Best ${d.best.time}` : '60 seconds'} color={p.shu} onPress={() => router.push('/dojo/arcade?mode=time')} />
        <ArcadeCard glyph="合" title="Match rush" sub={d.best.match ? `Best ${d.best.match}` : '90 seconds'} color={p.ai} onPress={() => router.push('/dojo/arcade?mode=match')} />
      </View>

      <Rule style={{ marginTop: 24 }} />
      <Segmented options={DLEVELS.map((l) => ({ value: String(l), label: `N${l}` }))} value={String(level)} onChange={(v) => setLevel(Number(v))} />

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 16 }}>
        <View style={{ backgroundColor: dojoLevelColor(p, level), borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Text style={{ fontFamily: fonts.bodyBold, color: p.onAccent, fontSize: 14 }}>N{level}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <T v="title">{LEVEL_INFO[level].en}</T>
        </View>
        <J size={15} color={p.muted}>{LEVEL_INFO[level].ja}</J>
      </View>
      <T v="italic" style={{ marginVertical: 6 }}>{LEVEL_INFO[level].blurb}</T>
      <ProgressBar value={doneInLevel / levelStages.length} color={dojoLevelColor(p, level)} height={4} />
      <T v="caption" style={{ marginTop: 4 }}>
        {doneInLevel} of {levelStages.length} stages · {levelStages.reduce((a, s) => a + s.w.length, 0)} words · {levelStages.reduce((a, s) => a + s.k.length, 0)} kanji
      </T>

      {cont ? (
        <Button
          label={cont.stage ? (doneInLevel ? 'Continue' : `Start N${level}`) : 'Face the gate keeper'}
          icon={cont.stage ? '進' : '関'}
          onPress={() => router.push(cont.stage ? `/dojo/stage/${cont.stage.id}` : `/dojo/boss/${cont.bossOf!.id}`)}
          style={{ marginTop: 12 }}
        />
      ) : doneInLevel === levelStages.length ? (
        <Pill text={`N${level} complete. 見事!`} style={{ marginTop: 12 }} />
      ) : null}

      <View style={{ gap: 10, marginTop: 16 }}>
        {sections.map((sec) => (
          <SectionCard
            key={sec.id}
            sec={sec}
            d={d}
            unlockAll={settings.unlockAll}
            expanded={open[sec.id] ?? sec.id === currentSec}
            onToggle={() => setOpen((o) => ({ ...o, [sec.id]: !(o[sec.id] ?? sec.id === currentSec) }))}
          />
        ))}
      </View>
      <T v="caption" center style={{ marginTop: 26 }}>
        Example sentences: Tanaka Corpus / Tatoeba (CC BY 2.0 FR). Vocabulary: JMdict-based JLPT lists.
      </T>
    </Screen>
  );
}

function ArcadeCard({ glyph, title, sub, color, onPress }: { glyph: string; title: string; sub: string; color: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
      <Seal text={glyph} size={36} color={color} />
      <View style={{ flex: 1 }}>
        <T v="h2" style={{ fontSize: 15 }}>{title}</T>
        <T v="caption">{sub}</T>
      </View>
    </Card>
  );
}

const PER_ROW = 4;

/** A section: its stages laid out as a winding sugoroku path, ending at the gate */
function SectionCard({ sec, d, unlockAll, expanded, onToggle }: { sec: DSection; d: DojoProgress; unlockAll: boolean; expanded: boolean; onToggle: () => void }) {
  const p = useTheme();
  const color = dojoLevelColor(p, sec.l);
  const stars = sec.st.reduce((a, id) => a + (d.stages[id]?.stars || 0), 0);
  const cleared = sectionCleared(d, sec.id);
  const firstOpen = stageUnlocked(d, sec.st[0], unlockAll);
  const kanji = sec.st.map((id) => getStage(id)!.k).join('');
  const nodes: (number | 'boss')[] = [...sec.st, 'boss'];
  const rows: (number | 'boss')[][] = [];
  for (let i = 0; i < nodes.length; i += PER_ROW) rows.push(nodes.slice(i, i + PER_ROW));
  const current = sec.st.find((id) => !stageDone(d, id) && stageUnlocked(d, id, unlockAll));

  return (
    <View style={[styles.section, { backgroundColor: p.card, borderColor: p.line, opacity: firstOpen ? 1 : 0.6 }]}>
      <Pressable onPress={onToggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
        {cleared ? <Seal text="済" size={36} color={color} /> : <View style={[styles.num, { borderColor: firstOpen ? color : p.line }]}><Text style={{ fontFamily: fonts.bodyBold, color: firstOpen ? color : p.muted }}>{sec.n}</Text></View>}
        <View style={{ flex: 1 }}>
          <T v="h2" style={{ fontSize: 16 }}>Section {sec.n}</T>
          <J size={15} color={p.muted} numberOfLines={1} style={{ letterSpacing: 2 }}>{kanji || 'vocabulary'}</J>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: p.gold }}>★ {stars}/{sec.st.length * 3}</Text>
          {!firstOpen ? <Text style={{ fontSize: 13 }}>🔒</Text> : <Text style={{ color: p.muted, fontSize: 16 }}>{expanded ? '⌃' : '⌄'}</Text>}
        </View>
      </Pressable>
      {expanded ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 16 }}>
          {rows.map((row, ri) => {
            const rev = ri % 2 === 1;
            const cells = rev ? [...row].reverse() : row;
            const pad = PER_ROW - row.length;
            return (
              <View key={ri}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  {rev ? Array.from({ length: pad }).map((_, i) => <View key={'p' + i} style={styles.cell} />) : null}
                  {cells.map((n, ci) => (
                    <View key={String(n)} style={[styles.cell, { flexDirection: 'row', alignItems: 'center' }]}>
                      <Node n={n} sec={sec} d={d} unlockAll={unlockAll} current={n === current} />
                      {ci < cells.length - 1 ? <View style={[styles.hline, { backgroundColor: p.line }]} /> : null}
                    </View>
                  ))}
                  {!rev ? Array.from({ length: pad }).map((_, i) => <View key={'p' + i} style={styles.cell} />) : null}
                </View>
                {ri < rows.length - 1 ? (
                  <View style={{ flexDirection: 'row' }}>
                    {Array.from({ length: PER_ROW }).map((_, ci) => (
                      <View key={ci} style={[styles.cell, { alignItems: 'flex-start' }]}>
                        {ci === (rev ? 0 : PER_ROW - 1) ? <View style={[styles.vline, { backgroundColor: p.line }]} /> : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function Node({ n, sec, d, unlockAll, current }: { n: number | 'boss'; sec: DSection; d: DojoProgress; unlockAll: boolean; current: boolean }) {
  const p = useTheme();
  const color = dojoLevelColor(p, sec.l);
  if (n === 'boss') {
    const open = bossUnlocked(d, sec.id, unlockAll);
    const cleared = sectionCleared(d, sec.id);
    return (
      <Pressable onPress={() => router.push(`/dojo/boss/${sec.id}`)} style={{ alignItems: 'center', width: 56 }}>
        <View style={[styles.gate, { borderColor: open ? color : p.line, backgroundColor: cleared ? color : open ? p.bg : p.bgAlt }]}>
          <J brush size={24} color={cleared ? p.onAccent : open ? color : p.muted} style={{ lineHeight: 30 }}>関</J>
        </View>
        <T v="caption" style={{ fontSize: 11 }}>{cleared ? `${d.bosses[sec.id].best}%` : 'Gate'}</T>
      </Pressable>
    );
  }
  const st = getStage(n)!;
  const done = stageDone(d, n);
  const unlocked = stageUnlocked(d, n, unlockAll);
  const idx = sec.st.indexOf(n) + 1;
  return (
    <Pressable disabled={!unlocked} onPress={() => router.push(`/dojo/stage/${n}`)} style={({ pressed }) => ({ alignItems: 'center', width: 56, opacity: pressed ? 0.75 : 1 })}>
      <View
        style={[
          styles.node,
          {
            borderColor: current ? p.shu : done ? color : unlocked ? color : p.line,
            borderWidth: current ? 3 : 1.5,
            backgroundColor: done ? color : unlocked ? p.bg : p.bgAlt,
          },
        ]}
      >
        {st.k ? (
          // the stage's first new kanji stands for it; the section header lists them all
          <J brush={false} bold size={19} color={done ? p.onAccent : unlocked ? p.ink : p.muted}>{Array.from(st.k)[0]}</J>
        ) : (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: done ? p.onAccent : unlocked ? p.ink : p.muted }}>{idx}</Text>
        )}
      </View>
      {done ? <Stars n={d.stages[n].stars} size={11} /> : current ? <T v="caption" style={{ fontSize: 11, color: p.shu }}>今</T> : <View style={{ height: 13 }} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  belt: { width: 14, height: 44, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  section: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  num: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  cell: { flex: 1, alignItems: 'center' },
  node: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  gate: { width: 50, height: 50, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  hline: { flex: 1, height: 2, marginBottom: 14 },
  vline: { width: 2, height: 18, marginLeft: 27 }, // under the centre of a 56px node
});
