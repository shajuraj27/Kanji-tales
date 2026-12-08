# Kanji Tales — Story Bible (N5 → N3)

## The world
**Hoshimachi (星町, "Star Town")** is a small town between a mountain and a river. In this world every kanji has a
living spirit, a **jidama (字霊)**. While people use a kanji, its spirit stays bright. When a kanji is forgotten, its
spirit fades and the thing it names starts to vanish: if 川 fades, the river goes quiet and grey; if 道 fades,
the roads blur into fog.

Something called **the Fading (かすれ)** has begun. Kanji are disappearing from Hoshimachi.

**Kanji Keepers** restore kanji spirits. To restore one, a Keeper finds where the spirit is hiding, understands it
(its meaning, its readings, how it is written) and writes it again with a brush. The reader is learning alongside
Ren, so every kanji introduced in a chapter is a kanji Ren restores (or meets) in that chapter.

## Main characters
- **Ren (レン)**: 15, new apprentice Keeper. Curious, kind, a bit clumsy, honest about not knowing things.
  Arrives in Hoshimachi in chapter 1.
- **Pon (ポン)**: a tanuki who can transform, badly (his tail always shows). Greedy for snacks, sarcastic,
  secretly brave. Ren's partner. Comic relief. Speaks casually (〜だぞ, 〜じゃん is fine for N4+; at N5 keep him simple).
- **Grandma Sumi (すみばあさん)**: the old Keeper of Hoshimachi, Ren's teacher. Calm, strict about stroke order,
  loves tea. Gives wise one-liners.
- **The Shimi (シミ)**: a creature like a spreading ink stain that eats kanji. Appears from chapter 10.
  Truth (revealed only at the end of N3): it is the lonely spirit of a forgotten kanji. It eats kanji because it wants
  people to feel what it feels: being forgotten. It is not evil; it ends up being saved.

Introduced in N4:
- **Hana (はな)**: runs her family's flower shop. Cheerful, practical, good at organizing. Becomes Ren's friend.
- **Daichi (だいち)**: fisherman's son, loud, strong, bad at studying, very loyal.
- **Dr. Mori (もり先生)**: an old scholar who runs a dusty research house on the hill. Absent-minded.

Introduced in N3:
- **Kaede (かえで)**: apprentice Keeper from the Silent Library in the capital. Brilliant, cold at first, believes
  only the strongest Keepers deserve to keep kanji. Rival, then friend. Carries a heavy secret about her family.
- **The Kanji King (字の王)**: an ancient, enormous spirit who holds the Keeper trials. Speaks in a grand style.

## Tone
Warm, funny, a little magical, sometimes moving. Think a gentle anime adventure. Every chapter should have
at least one funny moment (usually Pon) and one small emotional or surprising beat. Avoid lectures inside the story;
the kanji are *characters and objects in the plot*, not vocabulary lists.

## How kanji appear in the story
- Each chapter introduces its new kanji (from `src/data/chapters.json`). The chapter's plot should
  physically involve them: the spirit of 山 makes the mountain reappear; Ren hears 聞 through a giant ear, etc.
- Kanji spirits have personalities that come from their shape (休 = a person 亻 leaning on a tree 木 →
  a lazy spirit who is always resting). Use these in the plot and in the `spirits` field.
- Use each new kanji **at least 3 times**, in **different words**. Show both on'yomi and kun'yomi words when the kanji
  has both (e.g. 生: 先生 / 学生 (セイ) and 生まれる / 生きる (い・う)). Characters can even talk about the readings
  naturally ("This one has two voices!" says Pon).
- Words whose kanji the reader has not learned yet are written in hiragana/katakana. This is normal and expected.

## Grammar level by arc
- **N5 (ch 1–10)**: です/ます, simple past, 〜たい, 〜ましょう, short sentences (mostly under 20 characters
  of Japanese), simple dialogue. 20–30 sentences per chapter.
- **N4 (ch 11–27)**: te-form, casual speech in dialogue, 〜ている, 〜たら, 〜と思う, potential form,
  〜なければならない. 25–35 sentences.
- **N3 (ch 28–58)**: longer sentences, 〜ようにする, 〜ばかり, passive, causative, 〜わけ, some polite
  keigo from the King. 30–40 sentences.

## Arc outline and block hand-offs
Each writer block must start from the "Start state" and end at the "End state" so the blocks join up.

### Arc 1 — N5 "The Quiet Town" (ch 1–10)
Start: Ren arrives by boat in a grey, silent Hoshimachi and is met by Pon (in a very bad human disguise) and Grandma
Sumi. Ch 1 restores the numbers and 人/大/上: people reappear in the streets.
Middle: each chapter restores a part of the town: the mountain and river (ch 2), the moon and the book of the town
(ch 3), water and trees (ch 4), fire and directions (ch 5), Ren's memories of family and friends (ch 6), the cars and
money of the market (ch 7), the school and the rain (ch 8), time and the east/west/south gates (ch 9).
End (ch 10): the town's "words" come back (話 語 聞 読 書): people can talk, read and write again; the library bell rings.
But in the last scene a black ink stain moves across a page by itself: **the Shimi**. Grandma Sumi says the summer
festival is coming, and the Shimi must not ruin it.

### Arc 2 — N4 "The Festival of Lanterns" (ch 11–27)
Block B (ch 11–19). Start: the morning after ch 10. Preparations for the summer lantern festival (夏祭り) begin.
Ren meets Hana (ch 11–12) and Daichi (ch 13–14). The Shimi starts stealing kanji from festival things (the colors
of the lanterns, the songs, the food). Ren, Pon, Hana and Daichi chase it around town. End state (ch 19): the
Shimi steals 道, and all the roads turn to fog; the friends restore 道 by walking it together, and find a trail of
ink drops leading up the hill to an old research house.
Block C (ch 20–27). Start: they climb to the research house and meet Dr. Mori, who has been studying (研究) the
Shimi. Tests, a sickness in town caused by faded kanji (病院), learning songs, shopping and selling for the festival,
the train station, building the festival stage. End state (ch 27): festival night succeeds, lanterns fill the sky.
In the final scene a girl in grey (Kaede) watches from a roof, takes one torn page from the ground and disappears.

### Arc 3 — N3 "The Keeper Trials" (ch 28–58)
Block D (ch 28–37). Start: autumn. The Kanji King appears and announces the Keeper Trials: apprentices must prove
themselves. Ren meets Kaede, his rival. Trials: strength, voices, music, records, groups, decisions, counting,
truth. Kaede wins most; Ren wins by kindness and by remembering small things. End state (ch 37): a flood (流) during a
trial forces Ren and Kaede to work together; they find a glowing sphere (球): a "memory orb" that contains a forgotten
kanji's voice.
Block E (ch 38–47). Start: the orb leads them on a journey: harbor, mountain climb, an old garden, a cold night.
Feelings and doubt; Kaede slowly opens up (her family's Keeper name was disgraced long ago). The Shimi appears
stronger. End state (ch 47): someone steals the King's great scroll and Kaede is accused of the crime (罪). She runs
away. Ren is the only one who believes her.
Block F (ch 48–58). Start: Ren investigates to clear Kaede's name (犯, 判, 認). The truth: the Shimi took the scroll,
and the Shimi is the spirit of a forgotten kanji that Kaede's ancestors once tried to protect. Final confrontation:
instead of fighting, Ren, Kaede, Pon and friends *remember* the forgotten kanji and Ren hugs (抱) the Shimi, which turns
back into a bright spirit. Last chapter (58): they climb to the summit (頂) at dawn; from there they see the big city
beyond the mountains — the next adventure (N2) — "to be continued".

## Recurring jokes and motifs
- Pon's tail always gives away his disguise.
- Grandma Sumi: "Stroke order first. Always." (書き順が一番です。)
- Ren writes kanji in the air with his finger when he is thinking.
- Each restored spirit says a short line in its own style.
