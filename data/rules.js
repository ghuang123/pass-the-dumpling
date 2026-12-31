/* Rules cards v2 for each mini game.
   Every line is bilingual {en, zh}. Sections (shown in this order on the rules card):
   intro (what it is + why it's fun), steps (how a turn goes), leader, others, dont, example,
   points, win (how to score the most), edge ("What if…" rulings). */
(function(){
  var PD = window.PD = window.PD || {decks:{},games:[],data:{}};
  PD.rules = PD.rules || {};

  PD.rules.forehead = {
    intro: [
      {en:'Like Heads Up: the leader holds the phone to their forehead and can\'t see the word. Everyone else shouts clues!', zh:'就像“头顶猜词”：主持人把手机举在额头上，看不到词，其他人大声给提示！'},
      {en:'The fun is the happy chaos: everyone clueing at once, racing a 60-second clock.', zh:'好玩在于热闹：大家抢着给提示，和60秒赛跑。'}
    ],
    steps: [
      {en:'The leader picks a category.', zh:'主持人选一个类别。'},
      {en:'Hold the phone on your forehead, screen facing out. 3-2-1, go: 60 seconds.', zh:'把手机举在额头上，屏幕朝外。倒数3-2-1，开始：60秒。'},
      {en:'Everyone else gives clues at the same time.', zh:'其他人同时给提示。'},
      {en:'Leader: tap the RIGHT side (GOT IT 猜对) when you get it, the LEFT side (PASS 跳过) to pass.', zh:'主持人：猜对点右边（“猜对”），跳过点左边（“跳过”）。'},
      {en:'Time\'s up: check the list together. Wrong tap on the last word? Fix it with Undo 撤销.', zh:'时间到：大家一起看清单。点错了用“撤销”按钮改最后一个词。'},
      {en:'The leader picks who gave the best clues.', zh:'主持人选出提示给得最好的人。'}
    ],
    leader: [
      {en:'Hold the phone on your forehead, screen facing out. Don\'t peek!', zh:'把手机举在额头上，屏幕朝外。不许偷看！'},
      {en:'Listen to the clues and shout your guess. Any language is fine.', zh:'听大家的提示，大声说出答案。中文英文都可以。'},
      {en:'Got it? Tap the RIGHT side (GOT IT 猜对). Stuck? Tap the LEFT side (PASS 跳过) for a new word.', zh:'猜对了点右边（“猜对”）。猜不出来点左边（“跳过”），换下一个词。'}
    ],
    others: [
      {en:'Everyone gives clues at once: describe it, act it out, or make its sound.', zh:'大家一起给提示：可以描述、比划，或者学它的声音。'},
      {en:'Say what it looks like, where you find it, or what you do with it.', zh:'可以说它长什么样、在哪里能找到、用来做什么。'},
      {en:'Stuck on words? Act it out or hum its theme song.', zh:'说不出来？可以比划，或者哼它的主题曲。'}
    ],
    dont: [
      {en:'Don\'t say the word or any part of it.', zh:'不能说出这个词，也不能说其中的一部分。'},
      {en:'No rhymes and no "sounds like…" clues.', zh:'不能押韵，也不能说“听起来像……”。'},
      {en:'Don\'t spell it or say its first letter.', zh:'不能拼写，也不能说第一个字母。'},
      {en:'Don\'t just translate it, like saying 饺子 for Dumplings.', zh:'不能直接翻译，比如答案是Dumplings就说“饺子”。'},
      {en:'Don\'t point at the thing if it\'s in the room.', zh:'如果东西就在房间里，不能用手指它。'}
    ],
    example: {en:'Dumplings → "We fold these at New Year. They look like little purses!"', zh:'饺子 → “过年的时候我们一起包，长得像小钱包！”'},
    points: [
      {en:'+1 to the leader for every word guessed in 60 seconds.', zh:'60秒内每猜对一个词，主持人 +1 分。'},
      {en:'Passing costs nothing.', zh:'跳过不扣分。'},
      {en:'Family bonus: the leader picks the best clue giver, +1 to them.', zh:'家庭奖励：主持人选出提示最好的人，那个人 +1 分。'}
    ],
    win: [
      {en:'Guess as many words as you can in 60 seconds. Clue givers: be the clearest to win the +1.', zh:'60秒内猜对越多越好。给提示的人：提示最清楚的人赢 +1 分。'}
    ],
    edge: [
      {en:'Someone says the word? Pass it. That card doesn\'t count.', zh:'有人说出了这个词？跳过，这张不算分。'},
      {en:'Tapped the wrong side? On the time\'s-up screen, tap Undo 撤销 to switch the last word.', zh:'点错边了？在“时间到”页面点“撤销”，把最后一个词改过来。'},
      {en:'Time runs out mid-guess? The word on screen at the buzzer doesn\'t count.', zh:'猜到一半时间到了？铃响时屏幕上的词不算。'},
      {en:'Nobody can get it? Pass and keep going. More words = more chances.', zh:'大家都猜不出来？跳过继续，词越多机会越多。'},
      {en:'Leader peeked at the screen? Pass that word.', zh:'主持人偷看了屏幕？这个词跳过。'}
    ]
  };

  PD.rules.charades = {
    intro: [
      {en:'Speed charades: act out as many words as you can in 90 seconds, with no talking.', zh:'快速比划猜词：90秒内不说话，表演越多越好。'},
      {en:'The fun is the silly acting and everyone shouting guesses at once.', zh:'好玩在于搞笑的表演，和大家一起抢着猜。'},
      {en:'Or pick Classic charades 经典比划: act out one title or phrase (a 成语, movie, song, book or everyday saying) in 2 minutes, with the classic hand signals.', zh:'也可以选“经典比划”：2分钟内用经典手势表演一个题目（成语、电影、歌曲、书或日常短语）。'}
    ],
    steps: [
      {en:'The leader picks a category. Only the leader looks at the screen.', zh:'主持人选一个类别。只有主持人看屏幕。'},
      {en:'3-2-1, go: act out the word with no sounds.', zh:'倒数3-2-1，开始：不出声，把词表演出来。'},
      {en:'Everyone else shouts guesses in English or Chinese.', zh:'其他人用中文或英文大声猜。'},
      {en:'Someone gets it: tap Got it! 猜对了, then pick who guessed.', zh:'有人猜对了：点“猜对了”，再选是谁猜对的。'},
      {en:'Too hard? Tap Skip 跳过 (3 max). Broke a rule? Tap Foul 犯规 (3 max).', zh:'太难了？点“跳过”（最多3次）。犯规了？点“犯规”（最多3次）。'},
      {en:'When time\'s up, see the list and the points.', zh:'时间到后，看清单和得分。'},
      {en:'Classic charades: the leader picks Classic, then a category. After the pass screen only the leader sees the title. Tap Hide it and start: 2 minutes.', zh:'经典比划：主持人选“经典比划”，再选类别。传手机后只有主持人看题目。点“藏好，开始”：2分钟。'},
      {en:'Classic: show the category sign, then the word count with fingers (tap the number so everyone sees it). Act word by word or the whole thing. Someone says it: point to your nose, tap Got it and pick who.', zh:'经典比划：先比划类别，再用手指比出几个词（点一下数字让大家看到）。可以一个词一个词演，也可以演整个题目。有人猜对：指鼻子，点“猜对了”，选是谁。'}
    ],
    leader: [
      {en:'Only you look at the screen. Act out the word with no talking.', zh:'只有你看屏幕。不说话，把这个词表演出来。'},
      {en:'When someone gets it, tap Got it! 猜对了 and pick who guessed.', zh:'有人猜对了，点“猜对了”，再选是谁猜对的。'},
      {en:'Too hard? Tap Skip 跳过. You can skip up to 3 words.', zh:'太难了？点“跳过”，最多可以跳过3个词。'},
      {en:'Classic: your screen shows the hand-signal cheat sheet. Forgot the title? Peek 偷看 (only you look).', zh:'经典比划：屏幕上有手势表。忘了题目？点“偷看”（只有你看）。'}
    ],
    others: [
      {en:'Watch closely and shout guesses in English or Chinese.', zh:'仔细看，用中文或英文大声猜。'},
      {en:'Guess lots of things fast. Close guesses help the actor.', zh:'快速多猜几个。猜得接近也能帮表演的人。'},
      {en:'Watch for signals: fingers for how many words, ear tug for "sounds like".', zh:'注意手势：伸几根手指表示几个词，拉耳朵表示“听起来像”。'},
      {en:'Classic: watch the category sign and the word count first. The guess screen shows every hand signal.', zh:'经典比划：先看类别手势和词数。猜题页面上有所有手势。'}
    ],
    dont: [
      {en:'Actor: no words, no sounds, no mouthing words.', zh:'表演的人：不能说话、不能出声、不能做口型。'},
      {en:'No spelling letters in the air or with your hands.', zh:'不能在空中或用手比划字母或写字。'},
      {en:'No pointing at things in the room.', zh:'不能指房间里的东西。'},
      {en:'Classic: no letters or Chinese characters in the air, and no pointing at anything that spells or shows the title.', zh:'经典比划：不能在空中写字母或汉字，不能指能拼出或显示题目的东西。'}
    ],
    example: {en:'Panda → walk slowly on all fours, sit, then munch on pretend bamboo.', zh:'熊猫 → 慢慢地四脚爬，坐下来，假装啃竹子。'},
    points: [
      {en:'Each word guessed: +1 to the actor and +1 to whoever guessed it.', zh:'每猜对一个词：表演的人 +1 分，猜对的人 +1 分。'},
      {en:'Skipped or fouled words get no points.', zh:'跳过或犯规的词没有分。'},
      {en:'Classic: guessed in time: +2 to the actor and +2 to whoever got it. Time runs out, or a foul: no points.', zh:'经典比划：时间内猜中：表演的人+2，猜中的人+2。时间到或犯规：没有分。'}
    ],
    win: [
      {en:'Actor: get through as many words as you can. Guessers: shout first to grab the point.', zh:'表演的人：表演越多越好。猜的人：抢先喊出答案就能得分。'},
      {en:'Classic: use the signals to break the title into small pieces so your family gets it fast.', zh:'经典比划：用手势把题目拆成小块，让家人更快猜中。'}
    ],
    edge: [
      {en:'The actor talks or says the word? Tap Foul 犯规: that card is out, no points. It doesn\'t use a skip. Up to 3 fouls a turn, then use Skip 跳过.', zh:'表演的人说话或说出了词？点“犯规”：这张作废，没有分，不算跳过次数。一次表演最多3次，用完后请点“跳过”。'},
      {en:'Tapped Got it! by mistake? On the name list, pick Oops, nobody. Picked the wrong person? Tap Oops, undo 撤销: the points come off.', zh:'误点了“猜对了”？在名单上选“没人猜到”。选错了人？点“撤销”：分数会扣回来。'},
      {en:'Two people shout it at once? The actor picks who they heard first.', zh:'两个人同时喊出来？由表演的人选先听到的那个。'},
      {en:'Time runs out while you pick who guessed? That guess still counts.', zh:'正在选谁猜对时时间到了？这次仍然算分。'},
      {en:'Foul 犯规 is for broken rules only, not for hard words. Use Skip 跳过 for those.', zh:'“犯规”只用于违反规则，不是用来换难词的。难词请用“跳过”。'},
      {en:'Classic: don\'t know the title? Skip, new one 换一个: free, once a turn, only before or in the first 20 seconds. The clock starts over with the new title.', zh:'经典比划：不会演？“换一个”：免费，每轮一次，只能在开始前或前20秒内。换题后重新计时。'},
      {en:'Classic: the actor talks, mouths a word or writes it in the air? Tap Foul 犯规 and confirm: the turn ends with no points.', zh:'经典比划：表演的人说话、做口型或在空中写字？点“犯规”并确认：本轮结束，没有分。'},
      {en:'Classic: picked the wrong guesser? On the reveal, tap Oops, undo 撤销: the points come off. Time runs out while you pick? That pick still counts.', zh:'经典比划：选错了人？在揭晓页点“撤销”：分数会扣回来。正在选人时时间到了？仍然算分。'},
      {en:'Classic: a 成语 is 4 characters, so show 4. You can act in English or Chinese: show the count for the language you act in.', zh:'经典比划：成语是4个字，就比4。可以用英文或中文表演，比出你用的语言的词数。'}
    ]
  };

  PD.rules.threeways = {
    intro: [
      {en:'Like Monikers or Fishbowl: the same 5 words come back for 3 rounds, and each round the clues get harder.', zh:'就像“猜名人”游戏：同样的5个词出现三轮，每轮提示方式越来越难。'},
      {en:'The fun is the inside jokes: round 1 clues become shortcuts in rounds 2 and 3.', zh:'好玩在于“自家梗”：第1轮的提示，到第2、3轮就成了暗号。'}
    ],
    steps: [
      {en:'The leader picks a category. The game draws 5 words. Only the leader looks.', zh:'主持人选一个类别，游戏抽出5个词。只有主持人能看。'},
      {en:'Round 1 (40 seconds): describe each word without saying it.', zh:'第1轮（40秒）：描述每个词，不能说出这个词。'},
      {en:'Round 2 (40 seconds): give just ONE word as a clue.', zh:'第2轮（40秒）：只能说一个词作为提示。'},
      {en:'Round 3 (40 seconds): act it out, no talking.', zh:'第3轮（40秒）：只能表演，不能说话。'},
      {en:'Tap Got it! 猜对了 and pick who guessed. Skip 跳过 sends a word to the back.', zh:'猜对了点“猜对了”并选是谁。点“跳过”，这个词会排到后面。'},
      {en:'After round 3, see which words got guessed in each round.', zh:'第3轮结束后，看看每轮猜对了哪些词。'}
    ],
    leader: [
      {en:'You give clues for the same 5 words, 3 rounds in a row.', zh:'同样的5个词，你要连续给三轮提示。'},
      {en:'Round 1: describe it. Round 2: say just ONE word. Round 3: act it out.', zh:'第1轮：描述。第2轮：只说一个词。第3轮：只能表演。'},
      {en:'Tap Got it! 猜对了 and pick who guessed. Skip 跳过 sends a word to the back.', zh:'猜对了点“猜对了”并选是谁。点“跳过”，这个词会排到后面。'}
    ],
    others: [
      {en:'Shout guesses in any language. 40 seconds per round.', zh:'用任何语言大声猜。每轮40秒。'},
      {en:'Remember the words and clues! They come back in rounds 2 and 3.', zh:'记住这些词和提示！第2轮和第3轮还会再出现。'},
      {en:'In round 2, think back to what the leader said in round 1.', zh:'第2轮时，想想第1轮给过什么提示。'}
    ],
    dont: [
      {en:'Round 1: don\'t say the word, spell it, or just translate it.', zh:'第1轮：不能说出这个词、不能拼写、不能直接翻译。'},
      {en:'Round 2: only one word. No extra words, no acting.', zh:'第2轮：只能说一个词，不能多说，也不能比划。'},
      {en:'Round 3: no talking, no sounds, no pointing at things in the room.', zh:'第3轮：不能说话、不能出声、不能指房间里的东西。'}
    ],
    example: {en:'Moon → R1: "Round, bright, we eat mooncakes and look at it." R2: "Mooncake." R3: point up and make a circle.', zh:'月亮 → 第1轮：“圆圆的、亮亮的，中秋节边吃月饼边看。”第2轮：“月饼。”第3轮：指着天上画个圆。'},
    points: [
      {en:'Rounds 1 and 2: each guess is +1 to the leader and +1 to the guesser.', zh:'第1、2轮：每猜对一个，给提示的人 +1，猜对的人 +1。'},
      {en:'Round 3: each guess is +2 to the leader and +2 to the guesser.', zh:'第3轮：每猜对一个，给提示的人 +2，猜对的人 +2。'},
      {en:'Guess all 5 words in a round: +2 bonus for the leader.', zh:'一轮里5个词全猜对：给提示的人再加2分。'}
    ],
    win: [
      {en:'Get the most guesses over 3 rounds. Round 3 counts double, and clearing all 5 earns the bonus.', zh:'三轮里猜对越多越好。第3轮分数加倍，5个全猜对还有奖励。'}
    ],
    edge: [
      {en:'The leader says the word or breaks the round\'s rule? Tap Foul 犯规: that word is out for this round, no points. Up to 3 fouls over the 3 rounds, then use Skip 跳过.', zh:'主持人说出了词或违反了本轮规则？点“犯规”：这个词本轮作废，没有分。三轮加起来最多3次，用完后请点“跳过”。'},
      {en:'Tapped Got it! by mistake? On the name list, pick Oops, nobody. Already picked someone? Tap Oops, undo 撤销: the points come off and the word goes back in.', zh:'误点了“猜对了”？在名单上选“没人猜到”。已经选了人？点“撤销”：分数扣回，这个词放回去。'},
      {en:'Time runs out while you pick who guessed? That guess still counts. If it was the 5th word, the +2 all-clear bonus counts too.', zh:'正在选谁猜对时时间到了？这次仍然算分。如果是第5个词，全部猜对的2分奖励也算。'},
      {en:'In round 2, use the same one-word clue every time a word comes back.', zh:'第2轮里，同一个词再出现时，要用同一个提示词。'},
      {en:'Nobody gets a word? It just stays ✗ for that round. Try again next round!', zh:'某个词没人猜出来？本轮就记 ✗，下一轮再试！'}
    ]
  };

  PD.rules.hum = {
    intro: [
      {en:'Hum a song, no words, and the family races to name it.', zh:'只哼不唱，全家抢着说出歌名。'},
      {en:'The fun is the funny humming and the "oh, THAT song!" moment.', zh:'好玩在于搞笑的哼歌，和“啊，原来是这首！”的那一刻。'}
    ],
    steps: [
      {en:'The leader picks a music era. 3 songs, 40 seconds each.', zh:'主持人选一个年代。一共3首歌，每首40秒。'},
      {en:'Only the leader looks at the song card.', zh:'只有主持人看歌名卡。'},
      {en:'Don\'t know it? Tap Swap 换一首 (once per song) for a different one.', zh:'不会这首？点“换一首”（每首歌一次）。'},
      {en:'Hum or whistle. Everyone else shouts the title.', zh:'哼或吹口哨。其他人大声说出歌名。'},
      {en:'Stuck? Tap Hint 提示, then you may say the singer\'s name.', zh:'卡住了？点“提示”，然后可以说歌手名字。'},
      {en:'Got it: tap Got it! 猜对了, pick who, then add +1 if they also named the singer.', zh:'猜对了：点“猜对了”，选是谁；如果还说出了歌手，再 +1。'}
    ],
    leader: [
      {en:'Only you look. Hum or whistle the song for everyone. 3 songs, 40 seconds each.', zh:'只有你能看。把歌哼出来或用口哨吹出来。一共3首，每首40秒。'},
      {en:'Start with the most famous part, like the chorus.', zh:'从最有名的部分开始，比如副歌。'},
      {en:'Nobody close? Tap Hint 提示, then you may say the singer\'s name.', zh:'大家都猜不到？点“提示”，然后就可以说歌手的名字。'}
    ],
    others: [
      {en:'Shout the song title. English or Chinese title both count.', zh:'大声说出歌名。中文歌名或英文歌名都算。'},
      {en:'Name the singer too for a bonus point!', zh:'同时说出歌手，可以多得1分！'},
      {en:'Think about the era on screen: 2000s pop, Mandopop, throwbacks…', zh:'想想选的是哪个年代：2000年代流行、华语流行、怀旧金曲……'}
    ],
    dont: [
      {en:'No singing words or lyrics. Just hum, "la la", or whistle.', zh:'不能唱歌词。只能哼、唱“啦啦啦”或吹口哨。'},
      {en:'Don\'t say the singer\'s name until Hint is tapped.', zh:'没点“提示”之前，不能说歌手的名字。'},
      {en:'Don\'t act out the title. Only the music counts.', zh:'不能比划歌名，只能靠旋律。'}
    ],
    example: {en:'"Baby" (Justin Bieber) → hum the "baby, baby, baby, ohhh" chorus as "mm-mm, mm-mm, mm-mm, ohhh".', zh:'《Baby》（贾斯汀·比伯）→ 把“baby, baby, baby, ohhh”那段哼成“嗯嗯，嗯嗯，嗯嗯，哦～”。'},
    points: [
      {en:'Guess the title: +2 to the guesser and +1 to the hummer.', zh:'猜出歌名：猜对的人 +2，哼歌的人 +1。'},
      {en:'After a Hint: +1 to the guesser and +1 to the hummer.', zh:'用了提示之后：猜对的人 +1，哼歌的人 +1。'},
      {en:'Named the singer too (before any Hint): +1 more to the guesser.', zh:'还说出了歌手（没用提示时）：猜对的人再 +1。'},
      {en:'Skipped or missed songs get no points.', zh:'跳过或没猜出来的歌没有分。'}
    ],
    win: [
      {en:'Name the most songs, fast, before any hint. Title plus singer is worth +3.', zh:'在提示之前抢先猜出最多的歌。歌名加歌手一共 +3 分。'}
    ],
    edge: [
      {en:'Two people shout it at once? The hummer picks who was first.', zh:'两个人同时喊出来？由哼歌的人选谁先说的。'},
      {en:'Nobody gets it in 40 seconds? No points. On to the next song.', zh:'40秒没人猜出来？没有分，下一首。'},
      {en:'Tapped Got it! by mistake? Pick Nobody yet · keep humming: the clock picks up where it stopped. Picked the wrong person? Tap Oops, undo 撤销: the points come off.', zh:'误点了“猜对了”？选“还没人猜到”：计时从停下的地方继续。选错了人？点“撤销”：分数会扣回来。'},
      {en:'Swapped and still don\'t know it? Tap Skip 跳过. That uses up the song.', zh:'换了还是不会？点“跳过”，这首就用掉了。'},
      {en:'The hummer sang a real word? That song is out: tap Skip 跳过.', zh:'哼歌的人唱出了歌词？这首作废：点“跳过”。'}
    ]
  };

  PD.rules.mostlikely = {
    intro: [
      {en:'"Who is most likely to…?" Everyone votes in secret, then the counts are revealed.', zh:'“谁最可能……？”大家秘密投票，然后揭晓票数。'},
      {en:'The fun is the big reveal and the family stories it starts.', zh:'好玩在于揭晓的那一刻，还有大家想起的家庭故事。'}
    ],
    steps: [
      {en:'The leader reads the question out loud.', zh:'主持人把问题大声读出来。'},
      {en:'The leader secretly predicts who will get the most votes.', zh:'主持人偷偷预测谁会得到最多票。'},
      {en:'Pass the phone: everyone taps one name in secret. The leader votes last.', zh:'传手机：每人秘密点一个名字。主持人最后投。'},
      {en:'Reveal: bars show how many votes each person got. Not who voted for whom.', zh:'揭晓：只显示每人得了几票，不显示谁投了谁。'},
      {en:'Points go to everyone who voted for the top person.', zh:'投给得票最多的人，都能得分。'}
    ],
    leader: [
      {en:'Read the question out loud for everyone.', zh:'把问题大声读给大家听。'},
      {en:'In secret, predict who will get the most votes. Don\'t tell!', zh:'偷偷预测谁会得到最多票。不要说出来！'},
      {en:'Then you vote too, last.', zh:'然后你也要投票，最后一个投。'}
    ],
    others: [
      {en:'When the phone comes to you, tap one name. You can even pick yourself.', zh:'手机传到你手上时，点一个名字。也可以选自己。'},
      {en:'Vote honestly: who would REALLY do this? Think about real stories.', zh:'诚实投票：谁真的最可能这样做？想想真实发生过的事。'},
      {en:'Want points? Vote for who you think most people will pick.', zh:'想得分？投给你觉得大多数人会选的那个人。'}
    ],
    dont: [
      {en:'Don\'t peek at the screen when someone else votes.', zh:'别人投票的时候，不要偷看屏幕。'},
      {en:'Don\'t tell anyone who you voted for until the reveal.', zh:'揭晓之前，不要告诉别人你投了谁。'},
      {en:'Keep it kind. It\'s all in fun, no hurt feelings!', zh:'要友善哦。这只是好玩，别伤感情！'}
    ],
    example: {en:'"Who is most likely to fall asleep during a movie?" → everyone remembers Grandpa snoring last Sunday…', zh:'“谁最可能看电影看到睡着？” → 大家都想起上周日爷爷打呼噜……'},
    points: [
      {en:'+1 to everyone who voted for the person with the most votes.', zh:'投给得票最多的人，每人 +1 分。'},
      {en:'Leader predicted right: +2. In a tie, any tied person counts.', zh:'预测对了：主持人 +2 分。平票时，选中其中任何一人都算对。'}
    ],
    win: [
      {en:'Think like the family: vote for who most people will pick. Leader: nail the prediction for +2.', zh:'跟大家想的一样：投给大多数人会选的人。主持人：预测准了 +2 分。'}
    ],
    edge: [
      {en:'Tie at the top? Everyone tied is a winner, so votes for any of them score.', zh:'最高票平票？平票的人都算赢，投给其中任何一人都得分。'},
      {en:'Can I vote for myself? Yes!', zh:'可以投自己吗？可以！'},
      {en:'Who voted for me? The reveal shows counts only. The points list does show who voted with the crowd.', zh:'谁投了我？揭晓只显示票数。不过得分名单会显示谁投中了最高票。'},
      {en:'Tapped the wrong name? Votes are final once saved, so take a breath before you tap.', zh:'点错名字了？投票保存后就不能改，点之前想一想。'}
    ]
  };

  PD.rules.guess = {
    intro: [
      {en:'How well does your family know you? The leader answers 3 questions in secret, and the family guesses the answers.', zh:'家人有多了解你？主持人秘密回答3个问题，家人来猜答案。'},
      {en:'Pick from 4 choices, or type the answer yourself. The leader judges whether a typed guess is close enough.', zh:'可以从4个选项里选，也可以自己写答案。写的答案由主持人判断“差不多”就算对。'},
      {en:'Like the Newlywed Game, for the whole family. The fun is the stories behind the answers.', zh:'像“新婚夫妻游戏”，全家都能玩。好玩在于每个答案背后的故事。'}
    ],
    steps: [
      {en:'Others look away. The leader picks how to play: All multiple choice, One typed (the usual), or All typed.', zh:'其他人先别看。主持人选玩法：全部选择题、一题写答案（默认），或全部写答案。'},
      {en:'The leader answers 3 questions in secret: tap a choice, or type a short answer ✍️.', zh:'主持人秘密回答3个问题：点一个选项，或写一个简短的答案 ✍️。'},
      {en:'None of the choices fit? The leader picks Something else.', zh:'没有合适的选项？主持人选“其他”。'},
      {en:'Pass the phone: each player guesses all 3 of the leader\'s answers (tap, or type).', zh:'传手机：每人猜主持人的3个答案（点选或写）。'},
      {en:'Reveal, one question at a time. Typed: the leader shows their answer, then marks each guess ✓ close enough 差不多 or ✗.', zh:'一题一题揭晓。写答案题：主持人先亮出答案，再判每个猜测：差不多 ✓ 或 ✗。'},
      {en:'The leader tells the story behind each answer.', zh:'主持人讲讲每个答案背后的故事。'}
    ],
    leader: [
      {en:'Others look away. Pick how to play, then answer each question about YOU.', zh:'其他人先别看。选好玩法，再回答每个关于你的问题。'},
      {en:'Be honest! None of the choices fit? Tap Something else 其他 and tell us at the reveal.', zh:'要诚实！选项都不对？点“其他”，揭晓时告诉大家。'},
      {en:'Typed: keep it short (1 to 3 words). At the reveal, mark each guess. Same idea in English or Chinese? Your call.', zh:'写答案题：简短就好（1到3个词）。揭晓时判每个猜测。中英文意思一样？你说了算。'},
      {en:'After each reveal, tell the story behind your answer.', zh:'每题揭晓后，讲讲你为什么这样答。'}
    ],
    others: [
      {en:'In secret, guess what the leader said, for all 3 questions: tap a choice, or type it.', zh:'偷偷猜主持人的答案，3题都要猜：点选项，或写答案。'},
      {en:'Think about the leader, not yourself. What would THEY say?', zh:'想想主持人，而不是你自己。主持人会怎么回答？'},
      {en:'Typed: English or 中文 is fine. No idea? Tap I don\'t know 不知道.', zh:'写答案题：中文英文都可以。完全不知道？点“不知道”。'},
      {en:'Use what you know: their habits, favorite foods, past trips.', zh:'用你对他们的了解：习惯、爱吃的东西、去过的地方。'}
    ],
    dont: [
      {en:'No talking while people answer in secret.', zh:'别人秘密作答的时候不要说话。'},
      {en:'Don\'t peek at anyone else\'s screen.', zh:'不要偷看别人的答案。'},
      {en:'Leader: no hints or faces to give it away!', zh:'主持人：不能给提示，也不能用表情暗示！'},
      {en:'Leader: judge fairly. Close enough means the same idea, not the same spelling.', zh:'主持人：公平判分。“差不多”是意思一样，不是拼写一样。'}
    ],
    example: {en:'"What\'s my go-to snack?" Mom types Spicy chips. Grandma types 辣薯片: close enough, +2!', zh:'“我最常吃的零食是什么？”妈妈写了“Spicy chips”。奶奶写“辣薯片”：差不多，+2 分！'},
    points: [
      {en:'Multiple choice: +1 to each person who matches the leader\'s answer.', zh:'选择题：猜中主持人答案的人，每人 +1 分。'},
      {en:'Typed: +2 to each guess the leader marks ✓ close enough (typing it is harder).', zh:'写答案题：主持人判“差不多”✓ 的，每人 +2 分（写比选难）。'},
      {en:'Leader: +1 for each person who got it, up to +3 per question.', zh:'主持人：每有一个人猜中 +1 分，每题最多 +3 分。'},
      {en:'Something else, or a blank guess: no points for it.', zh:'选“其他”或没写答案：没有分。'}
    ],
    win: [
      {en:'Guessers: know the leader best and match all 3. Leader: answer honestly so your family can match you.', zh:'猜的人：最了解主持人，3题全中。主持人：诚实回答，家人才猜得中。'}
    ],
    edge: [
      {en:'None of the 4 choices fit? The leader picks Something else and tells the real answer. No points that question.', zh:'4个选项都不对？主持人选“其他”，说出真正的答案。这一题没有分。'},
      {en:'Nobody matches? No points that question, for anyone.', zh:'没人猜中？这一题大家都没有分。'},
      {en:'Same typed guess from two people? It shows once with both names, and both get the points.', zh:'两个人写的一样？只显示一次，两个人都得分。'},
      {en:'Exact same words as the leader start as ✓. The leader can change any mark before Done.', zh:'和主持人一字不差的答案自动打 ✓。按“打完分”之前，主持人都可以改。'},
      {en:'English vs Chinese, a typo, close but not quite? The leader decides.', zh:'中英文不同、打错字、差一点？主持人说了算。'},
      {en:'6 or more typed guesses? They all show at once: tap the close-enough ones, then Done.', zh:'6个以上的猜测？一次全部显示：点“差不多”的那些，再点“打完分”。'},
      {en:'Tapped the wrong answer? Answers are final once saved, so check before you tap.', zh:'点错了？答案保存后不能改，点之前看清楚。'},
      {en:'Disagree with the leader\'s answer? The leader\'s answer is final. It\'s their life!', zh:'不同意主持人的答案？以主持人为准，毕竟是主持人自己的事！'}
    ]
  };

  PD.rules.funny = {
    intro: [
      {en:'Like Quiplash: everyone writes funny answers. Two people answer each prompt and the rest vote, then everyone writes for the Last laugh final. Nobody knows who wrote what until the reveal.', zh:'就像“妙语连珠”：每个人都写搞笑答案。每题两个人写、其他人投票，最后大家一起写“最后一笑”决赛。揭晓之前，没人知道是谁写的。'},
      {en:'The fun is reading the answers out loud and the surprise of who wrote which.', zh:'好玩在于大声读答案，还有揭晓作者时的惊喜。'}
    ],
    steps: [
      {en:'The leader picks how to play: Everyone writes (2 rounds) or Quick (just two writers, one round).', zh:'主持人选玩法：人人都写（两轮），或快速（只有两个人写，一轮）。'},
      {en:'Round 1: up to 4 prompts, two writers on each. With 3 or 4 players everyone answers 2 prompts. With 9 or more, 8 writers take turns across the night.', zh:'第一轮：最多4题，每题两个人写。3到4人时每人写2题。9人以上时，每次轮流8个人写。'},
      {en:'Pass the phone: each writer gets 60 seconds for their prompts, in secret. Stuck? Tap Give me a joke 给我一个笑话.', zh:'传手机：每位作者一共60秒，秘密写自己的题目。想不出来？点“给我一个笑话”。'},
      {en:'Vote by show of hands: the phone goes to the leader and shows both answers as A and B, with no names. Read them out loud. Everyone who didn\'t write that prompt raises a hand for the funnier one, and the leader taps the count.', zh:'举手投票：手机交给主持人，显示A和B两个答案，不显示名字。大声读出来。没写这题的人举手选更好笑的，主持人点举手人数。'},
      {en:'Reveal: who wrote what, and the points.', zh:'揭晓：是谁写的，得了几分。'},
      {en:'Last laugh 最后一笑: pass the phone so everyone answers the same prompt (45 seconds each). Read all the answers out loud. Everyone raises a hand for 3 different answers, never their own. Every vote counts double.', zh:'最后一笑：传手机，每人回答同一个题目（每人45秒）。大声读所有答案。每人给3个不同的答案举手，不能投自己。每票双倍分。'},
      {en:'Quick: the leader and one random player write, then everyone else taps the funnier answer in secret.', zh:'快速：主持人和随机一位玩家写，其他人秘密点更好笑的答案。'}
    ],
    leader: [
      {en:'Pick Everyone writes or Quick. You write too.', zh:'选“人人都写”或“快速”。你也要写。'},
      {en:'Voting: read the answers out loud, count the hands, and tap the numbers.', zh:'投票时：大声读答案，数举手人数，点数字。'},
      {en:'Short is funnier! Surprise people with something silly.', zh:'越短越好笑！写点意想不到的傻话。'}
    ],
    others: [
      {en:'When the phone comes to you, write in secret. Nobody else looks!', zh:'手机传到你手上时，偷偷写。别人不许看！'},
      {en:'Voting: raise your hand for the answer that made you laugh more. Wrote that prompt? Keep your hand down and your poker face on.', zh:'投票时：给让你笑得更厉害的答案举手。这题是你写的？别举手，也别露馅。'},
      {en:'Last laugh: raise your hand for 3 different answers.', zh:'最后一笑：给3个不同的答案举手。'}
    ],
    dont: [
      {en:'No mean jokes about people at the table.', zh:'不能拿在场的人开刻薄的玩笑。'},
      {en:'Keep it family friendly for kids and grandparents.', zh:'内容要适合全家，小孩和老人都能看。'},
      {en:'Vote for the funniest answer, not your favorite person. Never vote for your own.', zh:'投最好笑的答案，不是投你最喜欢的人。不能投自己。'},
      {en:'Writers: don\'t say which answer is yours.', zh:'写的人：不要说哪个答案是你写的。'}
    ],
    example: {en:'"Why is the cat staring at me?" → "It\'s waiting for you to pay rent."', zh:'“猫为什么一直盯着我？” → “它在等你交房租。”'},
    points: [
      {en:'Round 1: +1 for every vote your answer gets.', zh:'第一轮：答案每得一票 +1 分。'},
      {en:'Sweep: every vote, with 3 or more votes: +1 bonus.', zh:'全票：拿到全部的票，且至少3票：额外 +1 分。'},
      {en:'Last laugh: +2 for every vote.', zh:'最后一笑：每得一票 +2 分。'},
      {en:'Give me a joke 给我一个笑话 left unchanged: it shows as the game\'s joke and earns half, rounded down.', zh:'用了“给我一个笑话”而且没改：显示为游戏的笑话，分数减半，向下取整。'},
      {en:'Quick: +1 per vote, +2 for a sweep with 2 or more voters. Need an idea? 没灵感？ left unchanged: half.', zh:'快速：每票 +1，至少2人投票且全票再 +2。用了“没灵感？”不改：减半。'}
    ],
    win: [
      {en:'Make the most people laugh. The Last laugh counts double, so save a good one!', zh:'逗笑最多的人。最后一笑双倍分，留一个好笑的！'}
    ],
    edge: [
      {en:'Same answer as your opponent? Jinx! No vote, no points. In the Last laugh, same answers share one card nobody can vote for.', zh:'和对手写得一样？撞答案！不投票，都没有分。最后一笑里，一样的答案合成一张卡，谁都不能投。'},
      {en:'Time ran out? Typed words still count. Nothing typed in round 1: the game writes a joke for you. It gets voted like any answer, but nobody gets its points. Nothing typed in the Last laugh: no card.', zh:'时间到了？已经打的字照样算。第一轮什么都没写：游戏帮你写一个笑话，照样投票，但谁都不得分。最后一笑没写：就没有卡。'},
      {en:'Votes tied? Both keep their votes. No bonus. Nobody raises a hand? No points for that prompt.', zh:'平票？各得自己的票数，没有奖励。没人举手？这题都没有分。'},
      {en:'The leader can\'t tap more hands than there are voters.', zh:'主持人点的举手人数不能超过投票人数。'},
      {en:'English, Chinese or both are fine, up to 60 characters.', zh:'中文、英文或混着写都可以，最多60个字。'}
    ]
  };

  PD.rules.fakefacts = {
    intro: [
      {en:'Like Fibbage: everyone writes a believable fake answer to a strange-but-true fact, then tries to spot the real one.', zh:'就像“谎言大师”：每人给一个奇怪但真实的冷知识编一个假答案，然后找出真答案。'},
      {en:'The fun is fooling your family with a fake that sounds totally real.', zh:'好玩在于用一个听起来很真的假答案骗到家人。'}
    ],
    steps: [
      {en:'The leader reads the fact with a blank out loud.', zh:'主持人大声读出带空格的冷知识。'},
      {en:'Pass the phone: everyone writes a fake answer in secret. With 6+ players, 4 or 5 writers take turns so it stays quick.', zh:'传手机：每人秘密写一个假答案。6人以上时，每次轮流由4到5人来写，节奏更快。'},
      {en:'Stuck? Tap Lie for me 帮我编 to fill in one of the game\'s fakes.', zh:'想不出来？点“帮我编”，用游戏写好的一个假答案。'},
      {en:'With only a few fakes, the game adds 1 or 2 of its own.', zh:'假答案太少时，游戏会自己加1到2个。'},
      {en:'Pass again: everyone (writers or not) picks the answer they think is real.', zh:'再传手机：所有人（写没写都一样）选出自己觉得是真的答案。'},
      {en:'Reveal: each fake and who it fooled, then the real answer.', zh:'揭晓：每个假答案骗到了谁，最后是真答案。'}
    ],
    leader: [
      {en:'Read the fact out loud, blank and all. You don\'t know the answer either!', zh:'把带空格的冷知识大声读出来。你也不知道答案！'},
      {en:'Then write a FAKE answer in secret, like everyone else (if you\'re a writer this turn).', zh:'然后和大家一样，偷偷写一个假答案（如果这次轮到你写）。'},
      {en:'Last, pick the answer you think is REAL.', zh:'最后，选出你觉得是真的答案。'}
    ],
    others: [
      {en:'Make your fake believable, like a real fact would sound.', zh:'假答案要写得像真的一样。'},
      {en:'Match the style: a number for a number, a place for a place.', zh:'跟题目配合：问数字就写数字，问地方就写地方。'},
      {en:'Keep it short. English or Chinese both work.', zh:'写短一点。中文英文都可以。'}
    ],
    dont: [
      {en:'Don\'t write the real answer if you know it. Write a fake!', zh:'就算你知道真答案，也不要写出来。要写假的！'},
      {en:'You can\'t pick your own fake answer.', zh:'不能选自己写的假答案。'},
      {en:'No peeking or talking while others write or pick.', zh:'别人写或选的时候，不要偷看也不要说话。'}
    ],
    example: {en:'"An octopus has ____ hearts." Fake: "two" (sounds real!). Real: "three".', zh:'“章鱼有____颗心脏。” 假答案：“两”（听起来很像真的！）。真答案：“三”。'},
    points: [
      {en:'Pick the real answer: +2.', zh:'选中真答案：+2 分。'},
      {en:'Your fake fools someone: +1 for each person fooled.', zh:'你的假答案骗到别人：每骗到一个人 +1 分。'},
      {en:'Typing the real answer earns nothing. Write a fake instead.', zh:'写出真答案没有分，要改写一个假的。'},
      {en:'Used Lie for me? That fake is yours: +1 for each person it fools.', zh:'用了“帮我编”？那个假答案就算你的：每骗到一个人 +1 分。'}
    ],
    win: [
      {en:'Spot the truth (+2) AND write a fake that fools lots of people (+1 each).', zh:'既要找出真答案（+2），又要写出能骗到很多人的假答案（每人 +1）。'}
    ],
    edge: [
      {en:'Typed the real answer? No points. The game asks you for a different fake.', zh:'写出了真答案？没有分，游戏会请你换一个假答案。'},
      {en:'Two people wrote the same fake? It shows once, and both get the points.', zh:'两人写了同样的假答案？只显示一次，两人都得分。'},
      {en:'Picked the game\'s own fake? No points, but no penalty either.', zh:'选中了游戏自己写的假答案？没有分，也不扣分。'},
      {en:'Not a writer this turn? You still pick, and finding the real answer is still +2.', zh:'这次没轮到你写？照样要选，找出真答案一样 +2 分。'},
      {en:'Nobody found the real answer? Then only the fakers score this time.', zh:'没人找出真答案？那这次只有写假答案的人得分。'}
    ]
  };

  // Overall "How to play" screen (Home → How to play 怎么玩).
  PD.rules.overview = {
    what: [
      {en:'Pass the Dumpling is a pass-the-phone party game for the whole family. One phone, 3 to 12 players.', zh:'传饺子是全家一起玩的传手机派对游戏。一部手机，3到12人。'},
      {en:'Every screen is in English and Chinese, so grandparents and kids can all play.', zh:'每个画面都有中英文，爷爷奶奶和小朋友都能玩。'}
    ],
    flow: [
      {en:'Add everyone and sit in that order. The phone passes around the table.', zh:'输入每个人的名字，按顺序坐好。手机沿着桌子传。'},
      {en:'Everyone leads once (twice if you pick 2 laps). Each turn is about 2 minutes.', zh:'每人当一次主持人（选两轮就当两次）。每轮大约2分钟。'},
      {en:'On your turn, spin for a random mini game (or choose one), read its rules card, then lead it.', zh:'轮到你时，转一转抽一个小游戏（或自己选一个），看规则卡，然后主持。'},
      {en:'Halfway: a New Year reflection. Everyone who shares gets a point.', zh:'进行到一半：新年回顾。分享的人都得1分。'},
      {en:'At the end: everyone writes a secret lantern wish, then we crown the Dumpling King.', zh:'最后：每人写一个秘密许愿灯，然后选出“饺子王”。'}
    ],
    scoring: [
      {en:'Points add up across every mini game all night. Guess, act, fool and vote to earn them.', zh:'整晚所有小游戏的分数加在一起。猜对、表演、骗到人、投中都能得分。'},
      {en:'Most points at the end wins the crown. Tied at the top? You share the crown.', zh:'最后分数最高的人得到皇冠。最高分平手？一起分享皇冠。'},
      {en:'Each rules card says how that game scores, plus "What if…" answers to settle arguments.', zh:'每张规则卡都写着这个游戏怎么得分，还有“如果……怎么办”来解决争议。'}
    ]
  };
})();
